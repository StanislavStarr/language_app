from collections.abc import Sequence
from dataclasses import dataclass

from app.integrations.ai.prompts.translate_meanings import PROMPT_VERSION
from app.integrations.ai.provider import (
    AIError,
    AIProvider,
    AIUsage,
    SenseCandidate,
    TranslateMeaningsRequest,
)

from evals.concurrency import run_limited
from evals.dataset import TranslateMeaningsCase
from evals.report import (
    UNKNOWN_MODEL,
    Failure,
    Metric,
    SuiteReport,
    first_model,
    sum_usage,
)

ACCEPTED_TARGET = 0.9
NO_USAGE = AIUsage(0, 0)


@dataclass(frozen=True, slots=True)
class MeaningOutcome:
    label: str
    returned: tuple[str, ...]
    acceptable: frozenset[str]

    @property
    def any_accepted(self) -> bool:
        return any(text in self.acceptable for text in self.returned)

    @property
    def first_accepted(self) -> bool:
        return bool(self.returned) and self.returned[0] in self.acceptable


@dataclass(frozen=True, slots=True)
class CaseOutcome:
    case_id: str
    meanings: tuple[MeaningOutcome, ...]
    error: str | None
    usage: AIUsage
    model: str


def normalized(texts: Sequence[str]) -> tuple[str, ...]:
    return tuple(text.strip().lower() for text in texts)


async def run_one(provider: AIProvider, case: TranslateMeaningsCase) -> CaseOutcome:
    request = TranslateMeaningsRequest(
        case.word,
        tuple(SenseCandidate(m.id, m.part_of_speech, m.gloss) for m in case.meanings),
    )
    try:
        result = await provider.translate_meanings(request)
    except AIError as error:
        return CaseOutcome(case.id, (), type(error).__name__, NO_USAGE, UNKNOWN_MODEL)
    by_id = {item.meaning_id: item.translations for item in result.value.items}
    meanings = tuple(
        MeaningOutcome(
            f"{case.id}/{meaning.id}",
            normalized(by_id.get(meaning.id, [])),
            frozenset(normalized(meaning.acceptable)),
        )
        for meaning in case.meanings
    )
    return CaseOutcome(case.id, meanings, None, result.usage, result.model)


def share(values: Sequence[bool]) -> float:
    return sum(values) / len(values) if values else 0.0


def failures_of(outcomes: Sequence[CaseOutcome]) -> list[Failure]:
    failures = [
        Failure(outcome.case_id, f"AI error: {outcome.error}")
        for outcome in outcomes
        if outcome.error is not None
    ]
    failures += [
        Failure(meaning.label, f"returned {list(meaning.returned)}")
        for outcome in outcomes
        for meaning in outcome.meanings
        if not meaning.any_accepted
    ]
    return failures


async def run(provider: AIProvider, cases: Sequence[TranslateMeaningsCase]) -> SuiteReport:
    outcomes = await run_limited(cases, lambda case: run_one(provider, case))
    meanings = [meaning for outcome in outcomes for meaning in outcome.meanings]
    total_meanings = sum(len(case.meanings) for case in cases)
    return SuiteReport(
        suite="translate_meanings",
        prompt_version=PROMPT_VERSION,
        model=first_model([o.model for o in outcomes]),
        judge_model=None,
        case_count=total_meanings,
        metrics=[
            Metric(
                "an accepted translation among those returned",
                sum(m.any_accepted for m in meanings) / total_meanings if total_meanings else 0.0,
                ACCEPTED_TARGET,
            ),
            Metric(
                "the first translation is accepted",
                sum(m.first_accepted for m in meanings) / total_meanings if total_meanings else 0.0,
            ),
            Metric(
                "requests that failed (AI error or invalid output)",
                share([o.error is not None for o in outcomes]),
            ),
        ],
        failures=failures_of(outcomes),
        usage=sum_usage([o.usage for o in outcomes]),
        judge_usage=NO_USAGE,
    )
