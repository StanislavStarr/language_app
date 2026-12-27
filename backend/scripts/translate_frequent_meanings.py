import argparse
import asyncio
import sys
from collections.abc import Sequence
from dataclasses import dataclass

from app.core.config import get_settings
from app.core.database import create_engine, create_session_factory
from app.core.models import load_all_models
from app.integrations.ai.provider import AIUsage
from app.modules.lexicon.bulk_translation import (
    BulkMeaningTranslation,
    BulkTranslationResult,
    TranslationPlan,
    estimate_usage,
)
from app.modules.lexicon.providers import build_ai_providers

DEFAULT_TOP_N = 5000
TOKENS_PER_MILLION = 1_000_000
RETRY_HINT = " (run again to retry; some technical meanings are rejected every time)"


@dataclass(frozen=True, slots=True)
class Prices:
    input_per_million: float
    output_per_million: float


@dataclass(frozen=True, slots=True)
class Options:
    top_n: int
    limit: int | None
    assume_yes: bool
    prices: Prices | None


def non_negative_float(text: str) -> float:
    value = float(text)
    if not 0 <= value < float("inf"):
        message = "must be a finite number that is not negative"
        raise argparse.ArgumentTypeError(message)
    return value


def positive_integer(text: str) -> int:
    value = int(text)
    if value < 1:
        message = "must be a positive integer"
        raise argparse.ArgumentTypeError(message)
    return value


def parse_arguments(arguments: Sequence[str] | None = None) -> Options:
    parser = argparse.ArgumentParser(
        description="Translate meanings of frequent words and phrasal verbs that have no Russian"
        " translation, once, with the basic AI model"
    )
    parser.add_argument("--top-n", type=positive_integer, default=DEFAULT_TOP_N)
    parser.add_argument("--limit", type=positive_integer, default=None)
    parser.add_argument("--yes", action="store_true")
    parser.add_argument("--price-input", type=non_negative_float, default=None)
    parser.add_argument("--price-output", type=non_negative_float, default=None)
    parsed = parser.parse_args(arguments)
    if (parsed.price_input is None) != (parsed.price_output is None):
        parser.error("--price-input and --price-output go together")
    prices = None if parsed.price_input is None else Prices(parsed.price_input, parsed.price_output)
    return Options(parsed.top_n, parsed.limit, parsed.yes, prices)


def cost_of(usage: AIUsage, prices: Prices) -> float:
    return (
        usage.input_tokens * prices.input_per_million
        + usage.output_tokens * prices.output_per_million
    ) / TOKENS_PER_MILLION


def render_cost(usage: AIUsage, prices: Prices | None) -> str:
    if prices is None:
        return "cost: pass --price-input and --price-output (USD per million tokens) to see it\n"
    return f"cost: about {cost_of(usage, prices):.4f} USD\n"


def render_plan(plan: TranslationPlan, prices: Prices | None) -> str:
    estimate = estimate_usage(plan)
    return (
        "this calls OpenAI and costs money\n"
        f"meanings to translate: {plan.meaning_count} in {len(plan.jobs)} requests\n"
        f"estimated tokens: {estimate.input_tokens} in, {estimate.output_tokens} out\n"
        f"estimated {render_cost(estimate, prices)}"
    )


def render_result(result: BulkTranslationResult, prices: Prices | None) -> str:
    return (
        f"translated meanings: {result.translated_meanings}\n"
        f"meanings left without translation: {result.failed_meanings}"
        f"{RETRY_HINT if result.failed_meanings else ''}\n"
        f"tokens: {result.usage.input_tokens} in, {result.usage.output_tokens} out"
        " (answers rejected by validation are not counted)\n"
        f"{render_cost(result.usage, prices)}"
    )


def confirmed() -> bool:
    sys.stdout.write("Continue? [y/N] ")
    sys.stdout.flush()
    return sys.stdin.readline().strip().lower() == "y"


async def run(options: Options) -> BulkTranslationResult | None:
    load_all_models()
    settings = get_settings()
    provider = build_ai_providers(settings).basic
    if provider is None or not settings.openai_model_free:
        message = "OPENAI_API_KEY and OPENAI_MODEL_FREE must be set"
        raise SystemExit(message)
    engine = create_engine(settings.database_url)
    try:
        service = BulkMeaningTranslation(create_session_factory(engine), provider)
        plan = await service.plan(options.top_n, options.limit)
        sys.stdout.write(render_plan(plan, options.prices))
        if not plan.jobs or not (options.assume_yes or confirmed()):
            return None
        return await service.run(plan)
    finally:
        await engine.dispose()


def main() -> None:
    options = parse_arguments()
    result = asyncio.run(run(options))
    if result is None:
        return
    sys.stdout.write(render_result(result, options.prices))
    raise SystemExit(1 if result.failed_meanings else 0)


if __name__ == "__main__":
    main()
