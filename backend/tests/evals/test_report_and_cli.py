from dataclasses import replace
from datetime import date
from pathlib import Path

import pytest
from app.integrations.ai.provider import AIUsage
from evals.__main__ import parse_arguments
from evals.report import (
    Failure,
    Metric,
    Prices,
    SuiteReport,
    estimated_cost,
    render_markdown,
    slug,
    write_report,
)
from evals.runner import Judges, judges_for, prices_from, run_suite, with_reasoning_effort
from evals.settings import EvalSettings
from pydantic import SecretStr
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.fakes.judge import FakeJudge

DAY = date(2026, 11, 28)


def sample_report() -> SuiteReport:
    return SuiteReport(
        suite="sense_selection",
        prompt_version="select_sense-v1",
        model="some-model",
        judge_model=None,
        case_count=40,
        metrics=[Metric("accuracy", 0.9, 0.85), Metric("recall", 0.5, 0.8), Metric("info", 0.1)],
        failures=[Failure("bank-river", "expected 2, got 1")],
        usage=AIUsage(1_000_000, 500_000),
        judge_usage=AIUsage(0, 0),
    )


def test_markdown_lists_metrics_verdicts_failures_and_cost() -> None:
    text = render_markdown(sample_report(), DAY, Prices(0.15, 0.60))

    assert text.startswith("# Eval: sense_selection (2026-11-28)")
    assert "`select_sense-v1`" in text
    assert "| accuracy | 0.900 | 0.85 | OK |" in text
    assert "| recall | 0.500 | 0.80 | BELOW TARGET |" in text
    assert "| info | 0.100 | - | - |" in text
    assert "- `bank-river`: expected 2, got 1" in text
    assert "$0.4500" in text


def test_cost_is_not_invented_without_prices() -> None:
    report = sample_report()

    assert estimated_cost(report, None) is None
    assert "not configured" in render_markdown(report, DAY, None)


def test_prices_come_from_settings_only_when_both_are_set() -> None:
    assert prices_from(EvalSettings()) is None
    both = EvalSettings(eval_input_price_per_million=1.0, eval_output_price_per_million=2.0)
    assert prices_from(both) == Prices(1.0, 2.0)


async def test_a_report_is_written_under_the_suite_name_and_date(tmp_path: Path) -> None:
    path = write_report(sample_report(), DAY, None, tmp_path)

    assert path == tmp_path / "sense_selection-select_sense-v1-some-model-2026-11-28.md"
    assert path.suffix == ".md"
    assert "## Metrics" in path.read_text(encoding="utf-8")


async def test_a_report_file_name_keeps_the_dots_of_the_model(tmp_path: Path) -> None:
    path = write_report(replace(sample_report(), model="gpt-6.1-terra"), DAY, None, tmp_path)

    assert path.name == "sense_selection-select_sense-v1-gpt-6.1-terra-2026-11-28.md"


async def test_the_translation_suite_needs_a_judge() -> None:
    with pytest.raises(ValueError, match="needs a judge"):
        await run_suite("text_translation", FakeAIProvider(), Judges(), None)


def test_every_suite_gets_only_the_judge_it_needs() -> None:
    settings = EvalSettings(openai_api_key=SecretStr("key"), openai_model="model")

    assert judges_for("text_translation", settings).translation is not None
    assert judges_for("text_translation", settings).content is None
    assert judges_for("meaning_content", settings).content is not None
    assert judges_for("sense_selection", settings) == Judges()
    assert judges_for("translate_meanings", settings) == Judges()


async def test_unknown_suite_is_rejected() -> None:
    with pytest.raises(ValueError, match="unknown suite"):
        await run_suite("nope", FakeAIProvider(), Judges(content=FakeJudge()), None)


async def test_content_suite_needs_a_judge() -> None:
    with pytest.raises(ValueError, match="needs a judge"):
        await run_suite("meaning_content", FakeAIProvider(), Judges(), None)


def test_command_line_accepts_a_known_suite_and_a_limit() -> None:
    parsed = parse_arguments(["run", "sense_selection", "--limit", "10"])

    assert (parsed.suite, parsed.limit) == ("sense_selection", 10)
    with pytest.raises(SystemExit):
        parse_arguments(["run", "unknown"])


def test_command_line_rejects_an_empty_run() -> None:
    with pytest.raises(SystemExit):
        parse_arguments(["run", "sense_selection", "--limit", "0"])


def test_failure_details_cannot_break_the_markdown_table() -> None:
    report = replace(
        sample_report(), failures=[Failure("x", "bad | cell\nwith newline " + "w" * 400)]
    )

    line = next(
        line for line in render_markdown(report, DAY, None).splitlines() if line.startswith("- `x`")
    )

    assert "|" not in line
    assert "\n" not in line
    assert len(line) < 260


def test_the_report_warns_when_the_judge_is_the_generator() -> None:
    report = replace(sample_report(), judge_model="some-model")

    assert "self-judging" in render_markdown(report, DAY, None)


def test_a_prompt_version_becomes_a_safe_file_name_part() -> None:
    assert (
        slug("meaning_content-v1 (judge content-judge-v1)")
        == "meaning_content-v1-judge-content-judge-v1"
    )
    assert slug("  Weird/Name?! ") == "weird-name"


def test_a_metric_with_a_ceiling_passes_only_at_or_below_it() -> None:
    assert Metric("leaks", 0.0, ceiling=0).passed is True
    assert Metric("leaks", 1.0, ceiling=0).passed is False
    assert Metric("leaks", 1.0).passed is None


def test_the_markdown_shows_a_ceiling_and_the_variant() -> None:
    report = replace(
        sample_report(), metrics=[Metric("leaks", 1.0, ceiling=0)], variant="top_k=6, chunk<=400"
    )

    markdown = render_markdown(report, DAY, None)

    assert "| leaks | 1.000 | <= 0 | BELOW TARGET |" in markdown
    assert "- Variant: `top_k=6, chunk<=400`" in markdown


def test_variants_of_one_prompt_get_separate_report_files(tmp_path: Path) -> None:
    base = sample_report()

    first = write_report(replace(base, variant="top_k=6"), DAY, None, tmp_path)
    second = write_report(replace(base, variant="top_k=8"), DAY, None, tmp_path)

    assert first != second
    assert {path.name for path in tmp_path.iterdir()} == {first.name, second.name}


def test_the_reasoning_effort_of_the_run_becomes_part_of_the_report_variant() -> None:
    none = EvalSettings(openai_reasoning_effort="none")
    low = EvalSettings(openai_reasoning_effort="low")

    assert (
        with_reasoning_effort(sample_report(), EvalSettings(openai_reasoning_effort=None)).variant
        == ""
    )
    assert with_reasoning_effort(sample_report(), none).variant == "reasoning none"
    booked = replace(sample_report(), variant="top_k=6")
    assert with_reasoning_effort(booked, low).variant == "top_k=6, reasoning low"
