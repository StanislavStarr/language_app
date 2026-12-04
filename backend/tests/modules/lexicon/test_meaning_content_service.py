import pytest
from app.integrations.ai.provider import AIUnavailableError
from app.integrations.ai.schemas.meaning_content import MeaningContentOutput
from app.modules.languages.enums import CefrLevel
from app.modules.languages.repository import LanguageRepository
from app.modules.lexicon.content_service import MeaningContentService
from app.modules.lexicon.exceptions import MeaningNotFoundError
from app.modules.lexicon.meaning_repository import MeaningRepository
from app.modules.lexicon.repository import LexemeRepository
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_lexeme, create_meaning
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.modules.lexicon.lookup_helpers import translations_for

CONTENT = MeaningContentOutput(
    definition="A place where people keep their money.",
    example="She opened an account at the bank.",
)
UNKNOWN_MEANING_ID = 999_999_999


def build_service(session: AsyncSession) -> MeaningContentService:
    return MeaningContentService(session, LexemeRepository(session), MeaningRepository(session))


async def russian_id(session: AsyncSession) -> int:
    language = await LanguageRepository(session).find_by_code("ru")
    assert language is not None
    return language.id


async def test_translating_an_unknown_meaning_raises_meaning_not_found(
    db_session: AsyncSession,
) -> None:
    service = build_service(db_session)

    with pytest.raises(MeaningNotFoundError):
        await service.translate(UNKNOWN_MEANING_ID, await russian_id(db_session), FakeAIProvider())


async def test_content_for_an_unknown_meaning_raises_meaning_not_found(
    db_session: AsyncSession,
) -> None:
    service = build_service(db_session)

    with pytest.raises(MeaningNotFoundError):
        await service.ensure_content(UNKNOWN_MEANING_ID, CefrLevel.B1, FakeAIProvider())


async def test_an_existing_translation_is_not_requested_again(db_session: AsyncSession) -> None:
    lexeme = await create_lexeme(db_session, "bank")
    meaning = await create_meaning(db_session, lexeme, "A place.", 1, translations={"ru": ["банк"]})
    ai = FakeAIProvider(translations=translations_for)

    translated = await build_service(db_session).translate(
        meaning.id, await russian_id(db_session), ai
    )

    assert translated is True
    assert ai.calls == []


async def test_a_missing_translation_is_generated_once(db_session: AsyncSession) -> None:
    lexeme = await create_lexeme(db_session, "bank")
    meaning = await create_meaning(db_session, lexeme, "A place.", 1)
    ai = FakeAIProvider(translations=translations_for)
    service = build_service(db_session)
    language_id = await russian_id(db_session)

    first = await service.translate(meaning.id, language_id, ai)
    second = await service.translate(meaning.id, language_id, ai)

    assert (first, second) == (True, True)
    assert [name for name, _ in ai.calls] == ["translate_meanings"]


async def test_ready_content_is_reused_without_calling_ai(db_session: AsyncSession) -> None:
    lexeme = await create_lexeme(db_session, "bank")
    meaning = await create_meaning(db_session, lexeme, "A place.", 1)
    ai = FakeAIProvider(content=CONTENT)
    service = build_service(db_session)

    first = await service.ensure_content(meaning.id, CefrLevel.B1, ai)
    second = await service.ensure_content(meaning.id, CefrLevel.B1, ai)

    assert first is not None
    assert second == first
    assert await service.ready_content_id(meaning.id, CefrLevel.B1) == first
    assert await service.ready_content_id(meaning.id, CefrLevel.C1) is None
    assert [name for name, _ in ai.calls] == ["generate_meaning_content"]


async def test_unavailable_ai_propagates_and_stores_no_content(db_session: AsyncSession) -> None:
    lexeme = await create_lexeme(db_session, "bank")
    meaning = await create_meaning(db_session, lexeme, "A place.", 1)
    service = build_service(db_session)

    with pytest.raises(AIUnavailableError):
        await service.ensure_content(
            meaning.id, CefrLevel.B1, FakeAIProvider(error=AIUnavailableError("down"))
        )

    assert await service.ready_content_id(meaning.id, CefrLevel.B1) is None
