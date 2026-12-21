import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, create_lexeme, create_phrasal_verb, sign_in_new_device

LOOKUP_URL = "/api/v1/lexemes/lookup"


async def lookup(client: AsyncClient, text: str) -> tuple[int, str | None]:
    headers = bearer(await sign_in_new_device(client))
    response = await client.post(
        LOOKUP_URL, json={"source": "manual", "text": text}, headers=headers
    )
    body = response.json()
    code = body["error"]["code"] if response.status_code != 200 else None
    return response.status_code, code


async def test_a_listed_phrasal_verb_may_have_three_words(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await create_phrasal_verb(db_session, "take care of", forms=["took care of"])

    assert await lookup(client, "take care of") == (200, None)
    assert await lookup(client, "Took  Care of") == (200, None)


async def test_three_words_outside_the_list_are_refused(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await create_phrasal_verb(db_session, "take care of")

    assert await lookup(client, "in the house") == (422, "phrase_not_allowed")
    assert await lookup(client, "take care off") == (422, "phrase_not_allowed")


async def test_a_lexeme_that_is_not_a_listed_phrasal_verb_is_refused_at_three_words(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await create_lexeme(db_session, "once in a")
    await create_lexeme(db_session, "by and by")

    assert await lookup(client, "by and by") == (422, "phrase_not_allowed")


@pytest.mark.parametrize("text", ["bank", "look up"])
async def test_one_and_two_words_need_no_list(client: AsyncClient, text: str) -> None:
    assert (await lookup(client, text))[0] == 200


async def test_four_words_are_refused_even_for_a_listed_phrasal_verb(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await create_phrasal_verb(db_session, "take care of")

    status, _ = await lookup(client, "take care of it")

    assert status == 422


async def test_a_form_of_a_lexeme_outside_the_list_does_not_open_the_exception(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await create_lexeme(db_session, "by and large", forms=["by and larger"])

    assert await lookup(client, "by and larger") == (422, "phrase_not_allowed")
