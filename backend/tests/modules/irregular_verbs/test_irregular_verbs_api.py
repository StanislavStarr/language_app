from app.modules.lexicon.models import IrregularVerb
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, create_lexeme, sign_in_new_device

URL = "/api/v1/irregular-verbs"


async def add_verb(
    session: AsyncSession, base: str, past_simple: str, past_participle: str
) -> IrregularVerb:
    lexeme = await create_lexeme(session, base)
    lexeme.ipa = f"/{base}/"
    lexeme.audio_url = f"https://audio.test/{base}.mp3"
    verb = IrregularVerb(
        base_lexeme_id=lexeme.id,
        past_simple=past_simple,
        past_participle=past_participle,
        past_simple_audio_url=f"https://audio.test/{past_simple}.mp3",
        translation="перевод",
    )
    session.add(verb)
    await session.flush()
    return verb


async def test_the_verbs_are_listed_alphabetically_with_their_forms_and_audio(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await add_verb(db_session, "take", "took", "taken")
    await add_verb(db_session, "go", "went", "gone")
    headers = bearer(await sign_in_new_device(client))

    response = await client.get(URL, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert [verb["base"] for verb in body] == ["go", "take"]
    assert body[0] == {
        "id": body[0]["id"],
        "base": "go",
        "base_ipa": "/go/",
        "base_audio_url": "https://audio.test/go.mp3",
        "past_simple": "went",
        "past_simple_audio_url": "https://audio.test/went.mp3",
        "past_participle": "gone",
        "past_participle_audio_url": None,
        "translation": "перевод",
    }


async def test_the_list_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(URL)).status_code == 401
