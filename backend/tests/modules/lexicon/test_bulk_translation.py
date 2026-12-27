import asyncio
from contextlib import nullcontext

import pytest
from app.integrations.ai.provider import (
    AIInvalidOutputError,
    AIUnavailableError,
    AIUsage,
    TranslateMeaningsRequest,
)
from app.integrations.ai.schemas.translations import MAX_MEANINGS_PER_REQUEST, TranslationsOutput
from app.modules.lexicon.bulk_translation import (
    BulkMeaningTranslation,
    TranslationJob,
    TranslationPlan,
    drain,
    estimate_usage,
    jobs_of,
)
from app.modules.lexicon.enums import LexemeType, TranslationSource
from app.modules.lexicon.models import Lexeme, Meaning, Translation
from app.modules.lexicon.untranslated_meanings import (
    UntranslatedMeaning,
    UntranslatedMeaningRepository,
)
from app.modules.usage.token_budget import SessionFactory
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_lexeme, create_meaning, create_phrasal_verb
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.modules.lexicon.conftest import InstallProviders
from tests.modules.lexicon.lookup_helpers import lookup, translations_for

TOP_N = 5000


def shared(session: AsyncSession) -> SessionFactory:
    return lambda: nullcontext(session)


def service(session: AsyncSession, ai: FakeAIProvider) -> BulkMeaningTranslation:
    return BulkMeaningTranslation(shared(session), ai, concurrency=1)


async def word(
    session: AsyncSession,
    text: str,
    rank: int | None,
    glosses: tuple[str, ...],
    *,
    translated_first: bool = False,
) -> list[Meaning]:
    lexeme = await create_lexeme(session, text, frequency_rank=rank)
    return [
        await create_meaning(
            session,
            lexeme,
            gloss,
            order,
            translations={"ru": ["готово"]} if translated_first and order == 1 else None,
        )
        for order, gloss in enumerate(glosses, start=1)
    ]


def rejecting_the_symbol_meaning(request: TranslateMeaningsRequest) -> TranslationsOutput:
    if any(meaning.gloss == "A symbol." for meaning in request.meanings):
        message = "a translation with Latin letters"
        raise AIInvalidOutputError(message)
    return translations_for(request)


def planned_meaning_ids(plan: TranslationPlan) -> set[int]:
    return {meaning_id for job in plan.jobs for meaning_id in job.meaning_ids}


async def ai_translations(session: AsyncSession) -> list[Translation]:
    return list(
        await session.scalars(select(Translation).where(Translation.source == TranslationSource.AI))
    )


async def test_the_plan_takes_untranslated_meanings_of_frequent_words_only(
    db_session: AsyncSession,
) -> None:
    _, second = await word(
        db_session, "loan", 10, ("Money lent.", "To lend money."), translated_first=True
    )
    [edge] = await word(db_session, "edge", TOP_N, ("A border.",))
    [rare] = await word(db_session, "rare", TOP_N + 1, ("Uncommon.",))
    [unranked] = await word(db_session, "unranked", None, ("No rank.",))

    plan = await service(db_session, FakeAIProvider()).plan(TOP_N, None)

    assert planned_meaning_ids(plan) == {second.id, edge.id}
    assert {rare.id, unranked.id}.isdisjoint(planned_meaning_ids(plan))


async def test_a_phrase_that_is_not_a_listed_phrasal_verb_is_not_planned(
    db_session: AsyncSession,
) -> None:
    lexeme = await create_lexeme(
        db_session, "by and large", frequency_rank=5, lexeme_type=LexemeType.PHRASE
    )
    meaning = await create_meaning(db_session, lexeme, "Generally.", 1)

    plan = await service(db_session, FakeAIProvider()).plan(TOP_N, None)

    assert meaning.id not in planned_meaning_ids(plan)


async def test_only_the_first_three_meanings_of_a_phrasal_verb_are_planned(
    db_session: AsyncSession,
) -> None:
    lexeme = await create_phrasal_verb(db_session, "give up")
    extra = [await create_meaning(db_session, lexeme, f"Sense {n}.", n) for n in range(2, 7)]

    plan = await service(db_session, FakeAIProvider()).plan(TOP_N, None)

    assert planned_meaning_ids(plan) == {extra[0].id, extra[1].id}


async def test_phrasal_verbs_come_first_and_words_follow_by_frequency(
    db_session: AsyncSession,
) -> None:
    [rarer] = await word(db_session, "rarer", 2, ("Less usual.",))
    [common] = await word(db_session, "common", 1, ("Usual.",))
    phrasal = await create_phrasal_verb(db_session, "give up")
    phrasal_meaning = await create_meaning(db_session, phrasal, "To stop trying.", 2)

    plan = await service(db_session, FakeAIProvider()).plan(TOP_N, None)

    ordered = [meaning_id for job in plan.jobs for meaning_id in job.meaning_ids]
    assert ordered == [phrasal_meaning.id, common.id, rarer.id]


async def test_a_limit_keeps_the_most_important_meanings(db_session: AsyncSession) -> None:
    [common] = await word(db_session, "common", 1, ("Usual.",))
    await word(db_session, "rarer", 2, ("Less usual.",))

    plan = await service(db_session, FakeAIProvider()).plan(TOP_N, 1)

    assert planned_meaning_ids(plan) == {common.id}


def test_a_lexeme_with_more_meanings_than_one_request_allows_is_split() -> None:
    meanings = [UntranslatedMeaning(lexeme_id=7, meaning_id=n) for n in range(25)]

    jobs = jobs_of(meanings)

    assert [len(job.meaning_ids) for job in jobs] == [MAX_MEANINGS_PER_REQUEST, 5]
    assert {job.lexeme_id for job in jobs} == {7}


def test_the_estimate_grows_with_requests_and_meanings() -> None:
    plan = TranslationPlan(jobs_of([UntranslatedMeaning(1, n) for n in range(3)]))

    estimate = estimate_usage(plan)

    assert estimate.input_tokens > 0
    assert estimate.output_tokens > 0
    assert estimate_usage(TranslationPlan(())) == AIUsage(0, 0)


async def test_translations_are_saved_as_ai_in_russian_and_tokens_are_counted(
    db_session: AsyncSession,
) -> None:
    [loan] = await word(db_session, "loan", 10, ("Money lent.",))
    bulk = service(db_session, FakeAIProvider(translations=translations_for))

    result = await bulk.run(await bulk.plan(TOP_N, None))

    assert [(item.meaning_id, item.text) for item in await ai_translations(db_session)] == [
        (loan.id, "ссуда")
    ]
    assert (result.translated_meanings, result.failed_meanings) == (1, 0)
    assert result.usage == AIUsage(10, 5)


async def test_a_second_run_finds_nothing_to_translate_and_spends_no_tokens(
    db_session: AsyncSession,
) -> None:
    await word(db_session, "loan", 10, ("Money lent.", "To lend money."))
    ai = FakeAIProvider(translations=translations_for)
    bulk = service(db_session, ai)
    await bulk.run(await bulk.plan(TOP_N, None))
    calls_after_first_run = len(ai.calls)

    second_plan = await bulk.plan(TOP_N, None)
    second = await bulk.run(second_plan)

    assert second_plan.jobs == ()
    assert second.translated_meanings == 0
    assert len(ai.calls) == calls_after_first_run


async def test_a_rejected_answer_is_not_saved_and_stays_in_the_next_plan(
    db_session: AsyncSession,
) -> None:
    await word(db_session, "loan", 10, ("Money lent.",))
    bulk = service(db_session, FakeAIProvider(error=AIInvalidOutputError("not Russian")))

    result = await bulk.run(await bulk.plan(TOP_N, None))

    assert (result.translated_meanings, result.failed_meanings) == (0, 1)
    assert await ai_translations(db_session) == []
    assert len((await bulk.plan(TOP_N, None)).jobs) == 1


async def test_a_rejected_request_is_retried_one_meaning_at_a_time(
    db_session: AsyncSession,
) -> None:
    [loan, symbol] = await word(db_session, "loan", 10, ("Money lent.", "A symbol."))
    ai = FakeAIProvider(translations=rejecting_the_symbol_meaning)
    bulk = service(db_session, ai)

    result = await bulk.run(await bulk.plan(TOP_N, None))

    assert [item.meaning_id for item in await ai_translations(db_session)] == [loan.id]
    assert (result.translated_meanings, result.failed_meanings) == (1, 1)
    assert planned_meaning_ids(await bulk.plan(TOP_N, None)) == {symbol.id}


async def test_an_unavailable_ai_fails_the_requests_without_stopping_the_run(
    db_session: AsyncSession,
) -> None:
    await word(db_session, "loan", 10, ("Money lent.",))
    await word(db_session, "bank", 11, ("A building.",))
    bulk = service(db_session, FakeAIProvider(error=AIUnavailableError("down")))

    result = await bulk.run(await bulk.plan(TOP_N, None))

    assert (result.translated_meanings, result.failed_meanings) == (0, 2)


async def test_the_lookup_of_a_translated_word_does_not_call_the_ai(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    await word(db_session, "loan", 10, ("Money lent.", "To lend money."))
    bulk = service(db_session, FakeAIProvider(translations=translations_for))
    await bulk.run(await bulk.plan(TOP_N, None))
    lookup_ai = FakeAIProvider()
    install_providers(ai=lookup_ai)

    response = await lookup(client, "loan", premium_in=db_session)

    assert [meaning["translations"] for meaning in response.json()["meanings"]] == [
        ["ссуда"],
        ["ссуда"],
    ]
    assert lookup_ai.calls == []


async def test_an_unavailable_ai_is_not_asked_again_meaning_by_meaning(
    db_session: AsyncSession,
) -> None:
    await word(db_session, "loan", 10, ("Money lent.", "To lend money.", "A thing lent."))
    ai = FakeAIProvider(error=AIUnavailableError("down"))
    bulk = service(db_session, ai)

    result = await bulk.run(await bulk.plan(TOP_N, None))

    assert len(ai.calls) == 1
    assert (result.translated_meanings, result.failed_meanings) == (0, 3)


async def test_a_database_error_fails_one_request_and_the_run_goes_on(
    db_session: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    await word(db_session, "loan", 10, ("Money lent.",))
    [bank] = await word(db_session, "bank", 11, ("A building.",))
    original = UntranslatedMeaningRepository.load

    async def failing_for_loan(
        self: UntranslatedMeaningRepository, lexeme_id: int, meaning_ids: tuple[int, ...]
    ) -> tuple[Lexeme, list[Meaning]] | None:
        if lexeme_id != bank.lexeme_id:
            raise OperationalError("select", {}, Exception("connection lost"))
        return await original(self, lexeme_id, meaning_ids)

    monkeypatch.setattr(UntranslatedMeaningRepository, "load", failing_for_loan)
    bulk = service(db_session, FakeAIProvider(translations=translations_for))

    result = await bulk.run(await bulk.plan(TOP_N, None))

    assert (result.translated_meanings, result.failed_meanings) == (1, 1)


async def test_the_workers_handle_every_job_once_and_run_side_by_side() -> None:
    jobs = [TranslationJob(lexeme_id=n, meaning_ids=(n,)) for n in range(40)]
    handled: list[int] = []
    running = 0
    most_running = 0

    async def handle(job: TranslationJob) -> None:
        nonlocal running, most_running
        running += 1
        most_running = max(most_running, running)
        await asyncio.sleep(0)
        handled.append(job.lexeme_id)
        running -= 1

    await drain(jobs, handle, workers=4)

    assert sorted(handled) == list(range(40))
    assert 1 < most_running <= 4
