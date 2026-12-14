from app.integrations.dictionary.provider import DictionaryEntry
from app.integrations.nlp.provider import UniversalPos
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, create_lexeme, create_meaning, sign_in_new_device
from tests.fakes.dictionary import FakeDictionaryProvider
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.fakes.nlp import FakeTextAnalyzer
from tests.modules.books.test_book_lookup import BookFixture, user_with_book
from tests.modules.lexicon.conftest import InstallProviders
from tests.modules.lexicon.lookup_helpers import ai_units_spent

QUICK_URL = "/api/v1/lexemes/quick-translation"


def body_for(book: BookFixture, fragment: str) -> dict[str, object]:
    span = book.span(fragment)
    return {key: value for key, value in span.items() if key != "source"}


async def test_a_known_word_is_translated_from_the_database_only(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers, book = await user_with_book(client, db_session)
    lexeme = await create_lexeme(db_session, "summer")
    await create_meaning(
        db_session, lexeme, "The warmest season.", 1, translations={"ru": ["лето"]}
    )
    await create_meaning(db_session, lexeme, "A bright period.", 2, translations={"ru": ["пора"]})
    ai = FakeAIProvider()
    dictionary = FakeDictionaryProvider()
    install_providers(ai=ai, dictionary=dictionary)

    response = await client.post(QUICK_URL, json=body_for(book, "summer"), headers=headers)

    assert response.status_code == 200
    assert response.json() == {"translation": "лето"}
    assert ai.calls == []
    assert dictionary.lookups == []
    assert await ai_units_spent(db_session) == 0


async def test_the_first_meaning_that_has_a_translation_is_used(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    lexeme = await create_lexeme(db_session, "summer")
    await create_meaning(db_session, lexeme, "The warmest season.", 1)
    await create_meaning(db_session, lexeme, "A bright period.", 2, translations={"ru": ["пора"]})

    response = await client.post(QUICK_URL, json=body_for(book, "summer"), headers=headers)

    assert response.json()["translation"] == "пора"


async def test_an_inflected_word_is_found_by_its_lemma(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers, book = await user_with_book(client, db_session)
    install_providers(analyzer=FakeTextAnalyzer({"smiled": ("smile", UniversalPos.VERB)}))
    lexeme = await create_lexeme(db_session, "smile", forms=["smiled"])
    await create_meaning(db_session, lexeme, "To grin.", 1, translations={"ru": ["улыбаться"]})

    response = await client.post(QUICK_URL, json=body_for(book, "smiled"), headers=headers)

    assert response.json() == {"translation": "улыбаться"}


async def test_a_word_missing_from_the_database_has_no_translation_and_asks_nobody(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers, book = await user_with_book(client, db_session)
    ai = FakeAIProvider()
    dictionary = FakeDictionaryProvider(
        {"summer": DictionaryEntry(word="summer", ipa=None, audio_url=None, meanings=())}
    )
    install_providers(ai=ai, dictionary=dictionary)

    response = await client.post(QUICK_URL, json=body_for(book, "summer"), headers=headers)

    assert response.status_code == 200
    assert response.json() == {"translation": None}
    assert ai.calls == []
    assert dictionary.lookups == []


async def test_a_known_word_without_any_russian_translation_has_no_translation(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    lexeme = await create_lexeme(db_session, "summer")
    await create_meaning(db_session, lexeme, "The warmest season.", 1)

    response = await client.post(QUICK_URL, json=body_for(book, "summer"), headers=headers)

    assert response.json()["translation"] is None


async def test_more_than_one_word_is_rejected(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)

    response = await client.post(QUICK_URL, json=body_for(book, "the summer"), headers=headers)

    assert response.status_code == 422


async def test_a_book_of_another_user_is_not_found(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    _, book = await user_with_book(client, db_session)
    stranger = bearer(await sign_in_new_device(client))

    response = await client.post(QUICK_URL, json=body_for(book, "summer"), headers=stranger)

    assert response.status_code == 404
