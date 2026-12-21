from collections.abc import Iterator
from contextlib import contextmanager

from app.modules.lexicon.enums import LexemeType
from app.modules.lexicon.models import Lexeme, PhrasalVerb
from httpx import AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, create_lexeme, create_meaning, sign_in_new_device

URL = "/api/v1/phrasal-verbs"


async def add_expression(
    session: AsyncSession, expression: str, rank: int, *glosses: str
) -> Lexeme:
    base, particle = expression.split(maxsplit=1)[0], expression.rsplit(maxsplit=1)[-1]
    lexeme = await create_lexeme(
        session, expression, lexeme_type=LexemeType.PHRASE, forms=[f"{expression} again"]
    )
    lexeme.ipa = f"/{expression}/"
    lexeme.audio_url = f"https://audio.test/{expression}.mp3"
    for order, gloss in enumerate(glosses):
        await create_meaning(
            session, lexeme, gloss, order, translations={"ru": [f"перевод {order}"]}
        )
    session.add(
        PhrasalVerb(lexeme_id=lexeme.id, base_verb=base, particle=particle, frequency_rank=rank)
    )
    await session.flush()
    return lexeme


@contextmanager
def count_statements(session: AsyncSession) -> Iterator[list[str]]:
    statements: list[str] = []
    connection = session.sync_session.get_bind()

    def record(_connection: object, _cursor: object, statement: str, *_rest: object) -> None:
        statements.append(statement)

    event.listen(connection, "before_cursor_execute", record)
    try:
        yield statements
    finally:
        event.remove(connection, "before_cursor_execute", record)


async def test_the_list_is_ordered_by_frequency_with_its_fields(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    second = await add_expression(db_session, "look for", 2, "To search.")
    first = await add_expression(db_session, "go on", 1, "To happen.", "To continue.")
    headers = bearer(await sign_in_new_device(client))

    response = await client.get(URL, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert [item["expression"] for item in body] == ["go on", "look for"]
    assert body[0] == {
        "id": body[0]["id"],
        "lexeme_id": first.id,
        "expression": "go on",
        "particle": "on",
        "frequency_rank": 1,
        "ipa": "/go on/",
        "audio_url": "https://audio.test/go on.mp3",
        "forms": ["go on again"],
        "meanings": [
            {
                "id": body[0]["meanings"][0]["id"],
                "part_of_speech": "noun",
                "gloss": "To happen.",
                "translations": ["перевод 0"],
            },
            {
                "id": body[0]["meanings"][1]["id"],
                "part_of_speech": "noun",
                "gloss": "To continue.",
                "translations": ["перевод 1"],
            },
        ],
    }
    assert body[1]["lexeme_id"] == second.id


async def test_only_the_three_main_meanings_are_returned_in_sense_order(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await add_expression(db_session, "go on", 1, "one", "two", "three", "four", "five")
    headers = bearer(await sign_in_new_device(client))

    [item] = (await client.get(URL, headers=headers)).json()

    assert [meaning["gloss"] for meaning in item["meanings"]] == ["one", "two", "three"]


async def test_an_expression_without_translations_still_shows_its_gloss(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    lexeme = await create_lexeme(db_session, "wake up", lexeme_type=LexemeType.PHRASE)
    await create_meaning(db_session, lexeme, "To stop sleeping.", 0)
    db_session.add(
        PhrasalVerb(lexeme_id=lexeme.id, base_verb="wake", particle="up", frequency_rank=1)
    )
    await db_session.flush()
    headers = bearer(await sign_in_new_device(client))

    [item] = (await client.get(URL, headers=headers)).json()

    assert item["meanings"][0]["translations"] == []
    assert item["meanings"][0]["gloss"] == "To stop sleeping."


async def test_the_number_of_queries_does_not_depend_on_the_list_size(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = bearer(await sign_in_new_device(client))
    await add_expression(db_session, "go on", 1, "one", "two")
    with count_statements(db_session) as one_expression:
        await client.get(URL, headers=headers)

    for rank, expression in enumerate(["look for", "wake up", "give up", "run out"], 2):
        await add_expression(db_session, expression, rank, "one", "two")
    with count_statements(db_session) as five_expressions:
        await client.get(URL, headers=headers)

    assert len(five_expressions) == len(one_expression)


async def test_an_empty_list_is_returned_as_an_empty_array(
    client: AsyncClient,
) -> None:
    headers = bearer(await sign_in_new_device(client))

    response = await client.get(URL, headers=headers)

    assert (response.status_code, response.json()) == (200, [])


async def test_the_list_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(URL)).status_code == 401
