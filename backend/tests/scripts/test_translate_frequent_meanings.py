import pytest
from app.integrations.ai.provider import AIUsage
from app.modules.lexicon.bulk_translation import (
    BulkTranslationResult,
    TranslationJob,
    TranslationPlan,
)
from scripts.translate_frequent_meanings import (
    DEFAULT_TOP_N,
    Prices,
    cost_of,
    parse_arguments,
    render_plan,
    render_result,
)

PLAN = TranslationPlan((TranslationJob(1, (10, 11)), TranslationJob(2, (20,))))


def test_the_defaults_cover_the_top_5000_words_without_a_limit_or_prices() -> None:
    options = parse_arguments([])

    assert (options.top_n, options.limit, options.assume_yes, options.prices) == (
        DEFAULT_TOP_N,
        None,
        False,
        None,
    )


def test_the_options_can_be_set() -> None:
    options = parse_arguments(
        [
            "--top-n",
            "100",
            "--limit",
            "20",
            "--yes",
            "--price-input",
            "0.1",
            "--price-output",
            "0.5",
        ]
    )

    assert (options.top_n, options.limit, options.assume_yes) == (100, 20, True)
    assert options.prices == Prices(0.1, 0.5)


@pytest.mark.parametrize(
    "arguments",
    [
        ["--price-input", "0.1"],
        ["--top-n", "0"],
        ["--limit", "-1"],
        ["--price-input", "-1", "--price-output", "0.5"],
        ["--price-input", "nan", "--price-output", "0.5"],
    ],
)
def test_inconsistent_arguments_are_rejected(arguments: list[str]) -> None:
    with pytest.raises(SystemExit):
        parse_arguments(arguments)


def test_the_cost_follows_the_prices_per_million_tokens() -> None:
    assert cost_of(AIUsage(2_000_000, 1_000_000), Prices(0.1, 0.5)) == pytest.approx(0.7)


def test_the_plan_names_meanings_requests_and_estimate() -> None:
    text = render_plan(PLAN, None)

    assert "this calls OpenAI and costs money" in text
    assert "meanings to translate: 3 in 2 requests" in text
    assert "estimated tokens:" in text
    assert "--price-input" in text


def test_the_plan_shows_the_estimated_cost_when_prices_are_given() -> None:
    assert "estimated cost: about" in render_plan(PLAN, Prices(0.1, 0.5))


def test_the_result_tells_how_to_retry_the_meanings_left() -> None:
    result = BulkTranslationResult(translated_meanings=2, failed_meanings=1, usage=AIUsage(500, 40))

    text = render_result(result, Prices(0.1, 0.5))

    assert "translated meanings: 2" in text
    assert "meanings left without translation: 1 (run again to retry;" in text
    assert "tokens: 500 in, 40 out" in text
    assert "cost: about" in text
