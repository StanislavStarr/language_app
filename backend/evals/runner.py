import sys
from dataclasses import dataclass, replace
from datetime import UTC, datetime
from pathlib import Path

from app.core.database import create_engine, create_session_factory
from app.core.models import load_all_models
from app.integrations.ai.openai_provider import OpenAIProvider
from app.integrations.ai.provider import AIProvider
from app.integrations.embeddings.openai_embeddings import OpenAIEmbeddingProvider
from app.modules.book_qa.search import params_from_settings

from evals.book_judge import OpenAIBookJudge
from evals.dataset import (
    BookQaCase,
    ContentCase,
    SenseCase,
    TextTranslationCase,
    TranslateMeaningsCase,
    read_jsonl,
)
from evals.judges import ContentJudge, OpenAIJudge
from evals.report import REPORTS_DIR, Prices, SuiteReport, render_markdown, write_report
from evals.settings import EvalSettings, get_eval_settings
from evals.suites import (
    book_qa,
    meaning_content,
    sense_selection,
    text_translation,
    translate_meanings,
)
from evals.translation_judge import OpenAITranslationJudge, TranslationJudge

SUITE_NAMES = (
    "sense_selection",
    "meaning_content",
    "translate_meanings",
    "text_translation",
    "book_qa",
)


def prices_from(settings: EvalSettings) -> Prices | None:
    if (
        settings.eval_input_price_per_million is None
        or settings.eval_output_price_per_million is None
    ):
        return None
    return Prices(settings.eval_input_price_per_million, settings.eval_output_price_per_million)


@dataclass(frozen=True, slots=True)
class Judges:
    content: ContentJudge | None = None
    translation: TranslationJudge | None = None


def judges_for(name: str, settings: EvalSettings) -> Judges:
    if name == "meaning_content":
        return Judges(content=OpenAIJudge.from_settings(settings))
    if name == "text_translation":
        return Judges(translation=OpenAITranslationJudge.from_settings(settings))
    return Judges()


async def run_suite(
    name: str,
    provider: AIProvider,
    judges: Judges,
    limit: int | None,
) -> SuiteReport:
    if name == "sense_selection":
        return await sense_selection.run(provider, read_jsonl(name, SenseCase, limit))
    if name == "meaning_content":
        if judges.content is None:
            message = "the meaning_content suite needs a judge"
            raise ValueError(message)
        return await meaning_content.run(
            provider, judges.content, read_jsonl(name, ContentCase, limit)
        )
    if name == "translate_meanings":
        return await translate_meanings.run(
            provider, read_jsonl(name, TranslateMeaningsCase, limit)
        )
    if name == "text_translation":
        if judges.translation is None:
            message = "the text_translation suite needs a judge"
            raise ValueError(message)
        return await text_translation.run(
            provider, judges.translation, read_jsonl(name, TextTranslationCase, limit)
        )
    message = f"unknown suite {name!r}"
    raise ValueError(message)


async def run_book_qa(
    settings: EvalSettings, provider: AIProvider, limit: int | None
) -> SuiteReport:
    load_all_models()
    engine = create_engine(settings.database_url)
    try:
        resources = book_qa.Resources(
            create_session_factory(engine),
            OpenAIEmbeddingProvider.from_settings(settings),
            params_from_settings(settings),
        )
        judge = OpenAIBookJudge.from_settings(settings)
        return await book_qa.run(
            resources, provider, judge, read_jsonl("book_qa", BookQaCase, limit)
        )
    finally:
        await engine.dispose()


def publish(report: SuiteReport, prices: Prices | None, directory: Path = REPORTS_DIR) -> Path:
    day = datetime.now(UTC).date()
    path = write_report(report, day, prices, directory)
    sys.stdout.write(render_markdown(report, day, prices))
    return path


def with_reasoning_effort(report: SuiteReport, settings: EvalSettings) -> SuiteReport:
    if settings.openai_reasoning_effort is None:
        return report
    effort = f"reasoning {settings.openai_reasoning_effort}"
    variant = f"{report.variant}, {effort}" if report.variant else effort
    return replace(report, variant=variant)


async def run_with_settings(name: str, limit: int | None) -> Path:
    settings = get_eval_settings()
    provider = OpenAIProvider.from_settings(settings)
    if name == "book_qa":
        report = await run_book_qa(settings, provider, limit)
    else:
        report = await run_suite(name, provider, judges_for(name, settings), limit)
    return publish(with_reasoning_effort(report, settings), prices_from(settings))
