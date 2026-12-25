from app.core.config import Settings
from app.integrations.ai.provider import AIUnavailableError, TranslateTextRequest
from app.integrations.ai.schemas.text_translation import TextTranslationOutput
from app.integrations.ai.tiers import AIProviders
from app.modules.books.enums import BookStatus
from app.modules.usage.dependencies import get_usage_service
from app.modules.usage.enums import UsageKind
from app.modules.usage.models import DailyUsage
from app.modules.usage.repository import DailyUsageRepository
from app.modules.usage.service import UsageService
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, make_premium, sign_in_new_user, user_id_of
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.modules.books.test_book_lookup import BookFixture, make_book, user_with_book
from tests.modules.lexicon.conftest import InstallProviders

TRANSLATE_URL = "/api/v1/lexemes/translate"
FRAGMENT = "The old man looked forward to the summer"
SENTENCE = "The old man looked forward to the summer, and he smiled."


def body_for(book: BookFixture, fragment: str = FRAGMENT, **overrides: object) -> dict[str, object]:
    span = book.span(fragment, **overrides)
    return {key: value for key, value in span.items() if key != "source"}


def russian(request: TranslateTextRequest) -> TextTranslationOutput:
    assert request.text == FRAGMENT
    assert request.sentence == SENTENCE
    return TextTranslationOutput(translation=" Старик ждал лета ")


async def test_a_passage_from_a_book_is_translated_without_being_stored(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers, book = await user_with_book(client, db_session)
    ai = FakeAIProvider(text_translation=russian)
    install_providers(ai=ai)

    response = await client.post(TRANSLATE_URL, json=body_for(book), headers=headers)

    assert response.status_code == 200
    assert response.json() == {
        "text": FRAGMENT,
        "translation": "Старик ждал лета",
        "context_sentence": SENTENCE,
    }
    assert [name for name, _ in ai.calls] == ["translate_text"]


async def test_a_selection_over_one_hundred_characters_is_rejected_before_the_ai_is_called(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers, book = await user_with_book(client, db_session)
    ai = FakeAIProvider(text_translation=TextTranslationOutput(translation="текст"))
    install_providers(ai=ai)
    too_long = body_for(book, "The old man looked forward to the summer, and he smiled. Nobody")

    response = await client.post(TRANSLATE_URL, json=too_long, headers=headers)

    assert response.status_code == 422
    assert response.json()["error"]["code"] in {"invalid_span", "phrase_crosses_sentence"}
    assert ai.calls == []


async def test_translation_needs_a_ready_book_the_user_can_see(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers, book = await user_with_book(client, db_session)
    stranger = bearer(await sign_in_new_user(client))
    me = (await client.get("/api/v1/users/me", headers=headers)).json()
    parsing = await make_book(db_session, me["id"], BookStatus.PARSING, sha="b")
    install_providers(ai=FakeAIProvider(text_translation=TextTranslationOutput(translation="да")))

    foreign = await client.post(TRANSLATE_URL, json=body_for(book), headers=stranger)
    not_ready = await client.post(TRANSLATE_URL, json=body_for(parsing), headers=headers)

    assert (foreign.status_code, not_ready.status_code) == (404, 409)


async def test_translation_reports_an_unavailable_ai_instead_of_failing(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers, book = await user_with_book(client, db_session)

    without_ai = await client.post(TRANSLATE_URL, json=body_for(book), headers=headers)
    install_providers(ai=FakeAIProvider(error=AIUnavailableError("down")))
    broken_ai = await client.post(TRANSLATE_URL, json=body_for(book), headers=headers)

    assert (without_ai.status_code, broken_ai.status_code) == (503, 503)
    assert broken_ai.json()["error"]["code"] == "ai_temporarily_unavailable"


async def test_translation_has_its_own_daily_counter_for_the_plan(
    client: AsyncClient,
    app: FastAPI,
    db_session: AsyncSession,
    install_providers: InstallProviders,
) -> None:
    headers, book = await user_with_book(client, db_session)
    ai = FakeAIProvider(text_translation=TextTranslationOutput(translation="текст"))
    install_providers(ai=ai)
    settings = Settings(daily_limit_text_translation_free=1)
    app.dependency_overrides[get_usage_service] = lambda: UsageService(
        db_session, DailyUsageRepository(db_session), settings
    )

    first = await client.post(TRANSLATE_URL, json=body_for(book), headers=headers)
    second = await client.post(TRANSLATE_URL, json=body_for(book), headers=headers)

    assert (first.status_code, second.status_code) == (200, 429)
    assert second.json()["error"]["details"]["kind"] == "text_translation"
    assert len(ai.calls) == 1
    spent = await db_session.scalars(select(DailyUsage.kind))
    assert set(spent) == {UsageKind.TEXT_TRANSLATION}


async def test_each_plan_translates_with_its_own_model(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    free_headers, free_book = await user_with_book(client, db_session)
    premium_headers, premium_book = await user_with_book(client, db_session)
    await make_premium(db_session, await user_id_of(client, premium_headers))
    basic = FakeAIProvider(text_translation=TextTranslationOutput(translation="дешёвый"))
    advanced = FakeAIProvider(text_translation=TextTranslationOutput(translation="сильный"))
    install_providers(ai=AIProviders(basic, advanced))

    free = await client.post(TRANSLATE_URL, json=body_for(free_book), headers=free_headers)
    premium = await client.post(TRANSLATE_URL, json=body_for(premium_book), headers=premium_headers)

    assert (free.json()["translation"], premium.json()["translation"]) == ("дешёвый", "сильный")
    assert (len(basic.calls), len(advanced.calls)) == (1, 1)
