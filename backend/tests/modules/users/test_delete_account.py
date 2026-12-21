from uuid import UUID

from app.core.database import Base
from app.core.models import load_all_models
from httpx import AsyncClient
from sqlalchemy import Table, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, sign_in_new_user
from tests.modules.books.book_samples import upload
from tests.modules.books.parsers.book_builders import build_fb2, english_paragraphs
from tests.modules.events.events_api import send
from tests.modules.study.study_setup import STUDY_URL, ready_item
from tests.modules.vocabulary.vocabulary_api import create_collection, new_meaning_id, save

ME_URL = "/api/v1/users/me"


def user_owned_columns() -> list[tuple[Table, str]]:
    load_all_models()
    owned = []
    for table in Base.metadata.sorted_tables:
        for column in table.columns:
            if any(fk.column.table.name == "user" for fk in column.foreign_keys):
                owned.append((table, column.name))
    return owned


async def rows_of(session: AsyncSession, user_id: UUID) -> dict[str, int]:
    counts: dict[str, int] = {}
    for table, column in user_owned_columns():
        statement = select(func.count()).select_from(table).where(table.c[column] == user_id)
        counts[table.name] = int(await session.scalar(statement) or 0)
    return counts


async def populate(client: AsyncClient, session: AsyncSession, token: str, tag: str = "a") -> UUID:
    headers = bearer(token)
    me = (await client.get(ME_URL, headers=headers)).json()
    user_id = UUID(me["id"])
    await client.patch(ME_URL, json={"complete_onboarding": True}, headers=headers)
    await create_collection(client, headers)
    await save(client, headers, await new_meaning_id(session, f"bank{tag}"))
    for word in ("apple", "pear"):
        await ready_item(session, user_id, f"{word}{tag}")
    await client.post(STUDY_URL, json={"size": 2}, headers=headers)
    chapters = [("The Arrival", english_paragraphs(3))]
    await upload(client, headers, "story.fb2", build_fb2(chapters))
    await send(client, headers, {"name": "word_tapped"})
    return user_id


async def test_deleting_the_account_removes_the_data_of_every_user_table(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    token = await sign_in_new_user(client)
    user_id = await populate(client, db_session, token)
    before = await rows_of(db_session, user_id)

    response = await client.delete(ME_URL, headers=bearer(token))
    after = await rows_of(db_session, user_id)

    assert response.status_code == 204
    populated = {name for name, count in before.items() if count}
    assert {
        "auth_identity",
        "auth_session",
        "email_code",
        "book",
        "collection",
        "daily_usage",
        "product_event",
        "study_session",
        "user_vocabulary_item",
    } <= populated
    assert not any(after.values())
    assert set(after) == set(before)


async def test_the_deleted_token_stops_working(client: AsyncClient) -> None:
    token = await sign_in_new_user(client)

    await client.delete(ME_URL, headers=bearer(token))
    response = await client.get(ME_URL, headers=bearer(token))

    assert response.status_code == 401


async def test_other_users_keep_their_data(client: AsyncClient, db_session: AsyncSession) -> None:
    leaving = await sign_in_new_user(client)
    staying = await sign_in_new_user(client)
    await populate(client, db_session, leaving, "l")
    stayer = await populate(client, db_session, staying, "s")
    expected = await rows_of(db_session, stayer)

    await client.delete(ME_URL, headers=bearer(leaving))

    assert await rows_of(db_session, stayer) == expected


async def test_a_new_account_after_deletion_is_a_different_user(client: AsyncClient) -> None:
    token = await sign_in_new_user(client)
    first = (await client.get(ME_URL, headers=bearer(token))).json()["id"]

    await client.delete(ME_URL, headers=bearer(token))
    again = await client.get(ME_URL, headers=bearer(await sign_in_new_user(client)))

    assert again.json()["id"] != first


async def test_deleting_requires_authentication(client: AsyncClient) -> None:
    assert (await client.delete(ME_URL)).status_code == 401


def tables_reached_from_user(*, cascade_only: bool) -> set[str]:
    load_all_models()
    reached = {"user"}
    grown = True
    while grown:
        grown = False
        for table in Base.metadata.tables.values():
            if table.name in reached:
                continue
            for fk in table.foreign_keys:
                follows = fk.ondelete == "CASCADE" or not cascade_only
                if follows and fk.column.table.name in reached:
                    reached.add(table.name)
                    grown = True
                    break
    return reached


def test_every_table_that_depends_on_a_user_is_removed_by_the_cascade() -> None:
    reachable = tables_reached_from_user(cascade_only=False)
    removed = tables_reached_from_user(cascade_only=True)

    assert reachable == removed
    assert {
        "book_chunk",
        "book_paragraph",
        "book_question",
        "book_series_item",
        "study_session_item",
    } <= removed
