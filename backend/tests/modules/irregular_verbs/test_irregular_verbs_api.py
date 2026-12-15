from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, sign_in_new_device
from tests.modules.irregular_verbs.verbs_setup import add_verb

URL = "/api/v1/irregular-verbs"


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
        "form_pattern": "ABC",
        "translation": "перевод",
    }


async def test_the_list_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(URL)).status_code == 401
