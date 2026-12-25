import pytest
from app.integrations.ai.provider import AIProviderError, AIUnavailableError
from app.integrations.dictionary.provider import (
    DictionaryEntry,
    DictionaryMeaning,
    DictionaryUnavailableError,
)
from app.modules.lexicon.enums import LexiconSource, PartOfSpeech
from app.modules.lexicon.models import Lexeme, Meaning
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_lexeme, create_meaning
from tests.fakes.dictionary import FakeDictionaryProvider
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.modules.lexicon.conftest import InstallProviders
from tests.modules.lexicon.lookup_helpers import (
    ai_units_spent,
    fallback_output,
    lookup,
    translations_for,
)

BLORP = DictionaryEntry(
    word="blorp",
    ipa="/blorp/",
    audio_url="https://example.org/blorp.mp3",
    meanings=(
        DictionaryMeaning("noun", "A made-up thing.", "Look at that blorp."),
        DictionaryMeaning("adjective", "Silly.", None),
        DictionaryMeaning("noun", "A made-up thing.", None),
    ),
)


async def test_word_missing_from_the_lexicon_is_taken_from_free_dictionary_and_stored(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    dictionary = FakeDictionaryProvider({"blorp": BLORP})
    install_providers(dictionary=dictionary)

    first = (await lookup(client, "blorp")).json()
    second = (await lookup(client, "blorp")).json()

    lexeme = (await db_session.scalars(select(Lexeme))).one()
    meanings = list(await db_session.scalars(select(Meaning).order_by(Meaning.sense_order)))
    assert first["lexeme"]["id"] == second["lexeme"]["id"] == lexeme.id
    assert (lexeme.source, lexeme.ipa) == (LexiconSource.FREE_DICTIONARY, "/blorp/")
    assert lexeme.audio_url == "https://example.org/blorp.mp3"
    assert [(m.part_of_speech, m.gloss) for m in meanings] == [
        (PartOfSpeech.NOUN, "A made-up thing."),
        (PartOfSpeech.ADJECTIVE, "Silly."),
    ]
    assert all(m.source == LexiconSource.FREE_DICTIONARY for m in meanings)
    assert dictionary.lookups == ["blorp"]


async def test_word_found_only_in_free_dictionary_comes_with_a_typo_suggestion(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    true = await create_lexeme(db_session, "true")
    await create_meaning(db_session, true, "In accordance with fact.", 1)
    thrue = DictionaryEntry(
        word="thrue",
        ipa=None,
        audio_url=None,
        meanings=(DictionaryMeaning("preposition", "Obsolete spelling of through.", None),),
    )
    install_providers(dictionary=FakeDictionaryProvider({"thrue": thrue}))

    first = (await lookup(client, "thrue")).json()
    second = (await lookup(client, "thrue")).json()

    assert first["lexeme"]["lemma"] == second["lexeme"]["lemma"] == "thrue"
    assert first["typo_suggestion"] == second["typo_suggestion"] == "true"


async def test_dictionary_failure_does_not_break_the_lookup(
    client: AsyncClient, install_providers: InstallProviders
) -> None:
    install_providers(dictionary=FakeDictionaryProvider(error=DictionaryUnavailableError("down")))

    response = await lookup(client, "blorp")

    assert response.status_code == 200
    assert response.json()["lexeme"] is None


async def test_unknown_word_is_created_from_ai_fallback_and_translated(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    ai = FakeAIProvider(
        fallback=fallback_output("A made-up thing.", "A silly idea."), translations=translations_for
    )
    install_providers(ai=ai)

    body = (await lookup(client, "Blorp", premium_in=db_session)).json()

    lexeme = (await db_session.scalars(select(Lexeme))).one()
    assert lexeme.source == LexiconSource.AI
    assert [(m["gloss"], m["translations"]) for m in body["meanings"]] == [
        ("A made-up thing.", ["ссуда"]),
        ("A silly idea.", ["ссуда"]),
    ]
    assert [name for name, _ in ai.calls] == ["generate_fallback_meanings", "translate_meanings"]
    assert await ai_units_spent(db_session) == 1


async def test_unknown_phrase_goes_to_ai_instead_of_suggesting_one_of_its_words(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    closely = await create_lexeme(db_session, "closely")
    await create_meaning(db_session, closely, "In a close manner.", 1)
    ai = FakeAIProvider(
        fallback=fallback_output("To examine something carefully."), translations=translations_for
    )
    install_providers(ai=ai)

    body = (await lookup(client, "look closely", premium_in=db_session)).json()

    assert body["lexeme"]["lemma"] == "look closely"
    assert body["typo_suggestion"] is None
    assert [name for name, _ in ai.calls] == ["generate_fallback_meanings", "translate_meanings"]


async def test_ai_that_does_not_know_the_word_returns_an_empty_answer(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    install_providers(ai=FakeAIProvider(fallback=fallback_output(found=False)))

    body = (await lookup(client, "qzxwvbnm", premium_in=db_session)).json()

    assert body["lexeme"] is None
    assert body["meanings"] == []
    assert body["typo_suggestion"] is None


async def test_typo_gets_a_suggestion_when_ai_does_not_know_the_word(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    beautiful = await create_lexeme(db_session, "beautiful")
    await create_meaning(db_session, beautiful, "Pleasing to look at.", 1)
    ai = FakeAIProvider(fallback=fallback_output(found=False))
    install_providers(ai=ai)

    body = (await lookup(client, "beautifull", premium_in=db_session)).json()

    assert body["lexeme"] is None
    assert body["typo_suggestion"] == "beautiful"
    assert [name for name, _ in ai.calls] == ["generate_fallback_meanings"]


async def test_word_missing_from_dictionaries_is_explained_by_ai_and_keeps_the_typo_hint(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    clothes = await create_lexeme(db_session, "clothes")
    await create_meaning(db_session, clothes, "Items worn on the body.", 1)
    ai = FakeAIProvider(
        fallback=fallback_output("Sheets and blankets on a bed."), translations=translations_for
    )
    install_providers(ai=ai)

    first = (await lookup(client, "bedclothes", premium_in=db_session)).json()
    second = (await lookup(client, "bedclothes", premium_in=db_session)).json()

    assert first["lexeme"]["lemma"] == second["lexeme"]["lemma"] == "bedclothes"
    assert first["typo_suggestion"] == second["typo_suggestion"] == "clothes"
    assert [name for name, _ in ai.calls] == ["generate_fallback_meanings", "translate_meanings"]


async def test_exact_word_wins_over_a_similar_one(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    for text in ("bank", "banks"):
        lexeme = await create_lexeme(db_session, text)
        await create_meaning(db_session, lexeme, f"About {text}.", 1, translations={"ru": ["банк"]})

    body = (await lookup(client, "bank")).json()

    assert body["lexeme"]["lemma"] == "bank"
    assert body["typo_suggestion"] is None


async def test_ai_failure_degrades_to_an_empty_answer(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    install_providers(ai=FakeAIProvider(error=AIUnavailableError("down")))

    response = await lookup(client, "blorp", premium_in=db_session)

    assert response.status_code == 200
    assert response.json()["lexeme"] is None
    assert response.json()["ai_limited"] is False


async def test_ai_provider_error_degrades_too(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    install_providers(ai=FakeAIProvider(error=AIProviderError("bad key")))

    assert (await lookup(client, "blorp", premium_in=db_session)).json()["lexeme"] is None


MISSPELLINGS = [
    ("houze", "house", [("house", 186), ("hose", 10710), ("hour", 675)]),
    ("recieve", "receive", [("receive", 1496), ("relieve", 10117), ("believe", 286)]),
    ("wotter", "water", [("water", 284), ("wetter", 32652), ("potter", 5999)]),
]


@pytest.mark.parametrize("scenario", MISSPELLINGS, ids=[item[0] for item in MISSPELLINGS])
async def test_a_misspelt_word_gets_the_common_word_that_sounds_alike(
    client: AsyncClient,
    db_session: AsyncSession,
    scenario: tuple[str, str, list[tuple[str, int]]],
) -> None:
    typo, expected, known = scenario
    for text, rank in known:
        lexeme = await create_lexeme(db_session, text, frequency_rank=rank)
        await create_meaning(db_session, lexeme, f"About {text}.", 1)

    body = (await lookup(client, typo)).json()

    assert body["lexeme"] is None
    assert body["typo_suggestion"] == expected


async def test_a_short_word_may_differ_by_one_letter_only(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    for text in ("bark", "bake"):
        lexeme = await create_lexeme(db_session, text)
        await create_meaning(db_session, lexeme, f"About {text}.", 1)

    near = (await lookup(client, "bart")).json()
    far = (await lookup(client, "bxqt")).json()

    assert near["typo_suggestion"] == "bark"
    assert far["typo_suggestion"] is None


async def test_a_correctly_spelt_word_gets_no_suggestion(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    for text in ("house", "hose"):
        lexeme = await create_lexeme(db_session, text)
        await create_meaning(db_session, lexeme, f"About {text}.", 1, translations={"ru": ["дом"]})

    body = (await lookup(client, "house")).json()

    assert body["lexeme"]["lemma"] == "house"
    assert body["typo_suggestion"] is None
