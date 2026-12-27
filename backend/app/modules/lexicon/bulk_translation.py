import asyncio
from collections.abc import Awaitable, Callable, Iterable, Sequence
from dataclasses import dataclass

import structlog
from sqlalchemy.exc import SQLAlchemyError

from app.integrations.ai.provider import (
    AIResult,
    AIUnavailableError,
    AIUsage,
    MeaningTranslationProvider,
    TranslateMeaningsRequest,
)
from app.integrations.ai.schemas.translations import MAX_MEANINGS_PER_REQUEST, TranslationsOutput
from app.modules.languages.service import build_language_service
from app.modules.lexicon.meaning_translator import MeaningTranslator
from app.modules.lexicon.repository import LexemeRepository
from app.modules.lexicon.untranslated_meanings import (
    UntranslatedMeaning,
    UntranslatedMeaningRepository,
)
from app.modules.usage.token_budget import SessionFactory

logger = structlog.get_logger()

DEFAULT_CONCURRENCY = 8
INPUT_TOKENS_PER_REQUEST = 250
INPUT_TOKENS_PER_MEANING = 25
OUTPUT_TOKENS_PER_MEANING = 28


@dataclass(frozen=True, slots=True)
class TranslationJob:
    lexeme_id: int
    meaning_ids: tuple[int, ...]


@dataclass(frozen=True, slots=True)
class TranslationPlan:
    jobs: tuple[TranslationJob, ...]

    @property
    def meaning_count(self) -> int:
        return sum(len(job.meaning_ids) for job in self.jobs)


@dataclass(frozen=True, slots=True)
class BulkTranslationResult:
    translated_meanings: int
    failed_meanings: int
    usage: AIUsage


@dataclass(slots=True)
class Tally:
    translated_meanings: int = 0
    failed_meanings: int = 0


class UsageCountingTranslation:
    def __init__(self, provider: MeaningTranslationProvider) -> None:
        self._provider = provider
        self._input_tokens = 0
        self._output_tokens = 0

    @property
    def usage(self) -> AIUsage:
        return AIUsage(self._input_tokens, self._output_tokens)

    async def translate_meanings(
        self, request: TranslateMeaningsRequest
    ) -> AIResult[TranslationsOutput]:
        result = await self._provider.translate_meanings(request)
        self._input_tokens += result.usage.input_tokens
        self._output_tokens += result.usage.output_tokens
        return result


def jobs_of(meanings: Sequence[UntranslatedMeaning]) -> tuple[TranslationJob, ...]:
    by_lexeme: dict[int, list[int]] = {}
    for item in meanings:
        by_lexeme.setdefault(item.lexeme_id, []).append(item.meaning_id)
    return tuple(
        TranslationJob(lexeme_id, tuple(ids[start : start + MAX_MEANINGS_PER_REQUEST]))
        for lexeme_id, ids in by_lexeme.items()
        for start in range(0, len(ids), MAX_MEANINGS_PER_REQUEST)
    )


def estimate_usage(plan: TranslationPlan) -> AIUsage:
    meanings = plan.meaning_count
    return AIUsage(
        len(plan.jobs) * INPUT_TOKENS_PER_REQUEST + meanings * INPUT_TOKENS_PER_MEANING,
        meanings * OUTPUT_TOKENS_PER_MEANING,
    )


async def drain[Job](
    jobs: Iterable[Job], handle: Callable[[Job], Awaitable[None]], workers: int
) -> None:
    pending = iter(jobs)

    async def work() -> None:
        for job in pending:
            await handle(job)

    async with asyncio.TaskGroup() as group:
        for _ in range(workers):
            group.create_task(work())


class BulkMeaningTranslation:
    def __init__(
        self,
        session_factory: SessionFactory,
        provider: MeaningTranslationProvider,
        concurrency: int = DEFAULT_CONCURRENCY,
    ) -> None:
        self._session_factory = session_factory
        self._provider = UsageCountingTranslation(provider)
        self._concurrency = concurrency

    async def plan(self, top_n: int, limit: int | None) -> TranslationPlan:
        async with self._session_factory() as session:
            russian = await build_language_service(session).get_language_by_code("ru")
            repository = UntranslatedMeaningRepository(session)
            found = [
                *await repository.of_phrasal_verbs(russian.id),
                *await repository.of_frequent_words(russian.id, top_n),
            ]
        return TranslationPlan(jobs_of(found[:limit]))

    async def run(self, plan: TranslationPlan) -> BulkTranslationResult:
        russian_id = await self._russian_id()
        tally = Tally()

        async def handle(job: TranslationJob) -> None:
            translated = await self._translate_job(job, russian_id)
            tally.translated_meanings += translated
            tally.failed_meanings += len(job.meaning_ids) - translated

        await drain(plan.jobs, handle, self._concurrency)
        return BulkTranslationResult(
            tally.translated_meanings, tally.failed_meanings, self._provider.usage
        )

    async def _russian_id(self) -> int:
        async with self._session_factory() as session:
            return (await build_language_service(session).get_language_by_code("ru")).id

    async def _translate_job(self, job: TranslationJob, russian_id: int) -> int:
        translated = await self._attempt(job, russian_id)
        if translated is None:
            return 0
        if translated > 0 or len(job.meaning_ids) == 1:
            return translated
        total = 0
        for meaning_id in job.meaning_ids:
            single = TranslationJob(job.lexeme_id, (meaning_id,))
            total += await self._attempt(single, russian_id) or 0
        return total

    async def _attempt(self, job: TranslationJob, russian_id: int) -> int | None:
        try:
            return await self._translate(job, russian_id)
        except (AIUnavailableError, SQLAlchemyError):
            logger.warning("bulk_translation_request_failed", lexeme_id=job.lexeme_id)
            return None

    async def _translate(self, job: TranslationJob, russian_id: int) -> int:
        async with self._session_factory() as session:
            loaded = await UntranslatedMeaningRepository(session).load(
                job.lexeme_id, job.meaning_ids
            )
            if loaded is None:
                return 0
            lexeme, meanings = loaded
            translator = MeaningTranslator(
                LexemeRepository(session), russian_id, raise_when_unavailable=True
            )
            translated = await translator.translate(self._provider, lexeme, meanings)
            await session.commit()
            return len(translated)
