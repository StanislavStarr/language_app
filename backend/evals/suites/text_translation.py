from collections.abc import Sequence
from dataclasses import dataclass

from app.integrations.ai.prompts.translate_text import PROMPT_VERSION
from app.integrations.ai.provider import AIError, AIProvider, AIUsage, TranslateTextRequest

from evals.concurrency import run_limited
from evals.dataset import TextTranslationCase
from evals.report import (
    UNKNOWN_MODEL,
    Failure,
    Metric,
    SuiteReport,
    first_model,
    sum_usage,
)
from evals.translation_judge import (
    TRANSLATION_JUDGE_PROMPT_VERSION,
    TranslationJudge,
    TranslationJudgeInput,
)

PASS_RATE_TARGET = 0.9
NO_USAGE = AIUsage(0, 0)


@dataclass(frozen=True, slots=True)
class Outcome:
    case_id: str
    translation: str | None
    error: str | None
    judge_passed: bool
    judge_reason: str | None
    usage: AIUsage
    judge_usage: AIUsage
    model: str

    @property
    def passed(self) -> bool:
        return self.error is None and self.judge_passed


async def run_one(
    provider: AIProvider, judge: TranslationJudge, case: TextTranslationCase
) -> Outcome:
    try:
        generated = await provider.translate_text(TranslateTextRequest(case.text, case.sentence))
    except AIError as error:
        return Outcome(
            case.id, None, type(error).__name__, False, None, NO_USAGE, NO_USAGE, UNKNOWN_MODEL
        )
    translation = generated.value.translation.strip()
    item = TranslationJudgeInput(case.text, case.sentence, case.reference, translation)
    try:
        judged = await judge.judge(item)
    except AIError as error:
        return Outcome(
            case.id,
            translation,
            f"judge {type(error).__name__}",
            False,
            None,
            generated.usage,
            NO_USAGE,
            generated.model,
        )
    return Outcome(
        case.id,
        translation,
        None,
        judged.verdict.passed,
        judged.verdict.reason,
        generated.usage,
        judged.usage,
        generated.model,
    )


def describe_failure(outcome: Outcome) -> Failure:
    if outcome.error is not None:
        return Failure(outcome.case_id, f"AI error: {outcome.error}")
    return Failure(outcome.case_id, f"{outcome.translation}: {outcome.judge_reason}")


async def run(
    provider: AIProvider, judge: TranslationJudge, cases: Sequence[TextTranslationCase]
) -> SuiteReport:
    outcomes = await run_limited(cases, lambda case: run_one(provider, judge, case))
    total = len(outcomes)
    return SuiteReport(
        suite="text_translation",
        prompt_version=f"{PROMPT_VERSION} (judge {TRANSLATION_JUDGE_PROMPT_VERSION})",
        model=first_model([o.model for o in outcomes]),
        judge_model=judge.model,
        case_count=total,
        metrics=[
            Metric(
                "pass rate (judge)",
                sum(o.passed for o in outcomes) / total if total else 0.0,
                PASS_RATE_TARGET,
            ),
            Metric(
                "requests that failed (AI or judge error)",
                sum(o.error is not None for o in outcomes) / total if total else 0.0,
            ),
        ],
        failures=[describe_failure(o) for o in outcomes if not o.passed],
        usage=sum_usage([o.usage for o in outcomes]),
        judge_usage=sum_usage([o.judge_usage for o in outcomes]),
    )
