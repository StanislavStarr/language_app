from enum import StrEnum

from app.core.database import Base
from app.core.models import load_all_models
from httpx import AsyncClient
from sqlalchemy import Table, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from tests.factories import bearer, sign_in_new_user
from tests.modules.books.test_reader import readable_book
from tests.modules.users.test_delete_account import ME_URL, populate


class Ownership(StrEnum):
    ACCOUNT = "account"
    DIRECT = "direct"
    VIA_PARENT = "via_parent"
    SHARED = "shared"
    UNLINKED_PERSONAL = "unlinked_personal"
    UNLINKED_TECHNICAL = "unlinked_technical"


INVENTORY = {
    "user": Ownership.ACCOUNT,
    "auth_identity": Ownership.DIRECT,
    "auth_session": Ownership.DIRECT,
    "email_code": Ownership.DIRECT,
    "daily_usage": Ownership.DIRECT,
    "product_event": Ownership.DIRECT,
    "user_vocabulary_item": Ownership.DIRECT,
    "collection": Ownership.DIRECT,
    "book": Ownership.DIRECT,
    "book_series": Ownership.DIRECT,
    "book_series_item": Ownership.DIRECT,
    "reading_progress": Ownership.DIRECT,
    "bookmark": Ownership.DIRECT,
    "book_question": Ownership.DIRECT,
    "study_session": Ownership.DIRECT,
    "collection_item": Ownership.VIA_PARENT,
    "book_upload": Ownership.VIA_PARENT,
    "book_cover": Ownership.VIA_PARENT,
    "book_chapter": Ownership.VIA_PARENT,
    "book_paragraph": Ownership.VIA_PARENT,
    "book_chunk": Ownership.VIA_PARENT,
    "study_session_item": Ownership.VIA_PARENT,
    "language": Ownership.SHARED,
    "lexeme": Ownership.SHARED,
    "lexeme_form": Ownership.SHARED,
    "meaning": Ownership.SHARED,
    "translation": Ownership.SHARED,
    "meaning_content": Ownership.SHARED,
    "irregular_verb": Ownership.SHARED,
    "phrasal_verb": Ownership.SHARED,
    "sense_selection": Ownership.SHARED,
    "support_ticket": Ownership.UNLINKED_PERSONAL,
    "support_processed_update": Ownership.UNLINKED_TECHNICAL,
    "auth_attempt": Ownership.UNLINKED_TECHNICAL,
    "ai_daily_tokens": Ownership.UNLINKED_TECHNICAL,
}


def tables() -> dict[str, Table]:
    load_all_models()
    return {table.name: table for table in Base.metadata.sorted_tables}


def user_foreign_keys(table: Table) -> list[tuple[str, str | None]]:
    return [
        (column.name, foreign_key.ondelete)
        for column in table.columns
        for foreign_key in column.foreign_keys
        if foreign_key.column.table.name == "user"
    ]


def test_every_table_is_classified_by_who_owns_its_data() -> None:
    assert set(INVENTORY) == set(tables())


def test_a_table_references_the_user_exactly_when_it_is_directly_owned() -> None:
    for name, table in tables().items():
        assert bool(user_foreign_keys(table)) == (INVENTORY[name] == Ownership.DIRECT), name


def test_every_reference_to_the_user_is_deleted_with_the_account() -> None:
    for name, table in tables().items():
        assert all(ondelete == "CASCADE" for _, ondelete in user_foreign_keys(table)), name


def test_every_table_owned_through_a_parent_cascades_down_to_a_directly_owned_table() -> None:
    found = tables()

    def reaches_owner(name: str, visited: frozenset[str]) -> bool:
        if INVENTORY[name] in {Ownership.DIRECT, Ownership.ACCOUNT}:
            return True
        parents = {
            foreign_key.column.table.name
            for column in found[name].columns
            for foreign_key in column.foreign_keys
            if foreign_key.ondelete == "CASCADE"
        } - visited
        return any(reaches_owner(parent, visited | {name}) for parent in parents)

    for name, ownership in INVENTORY.items():
        if ownership == Ownership.VIA_PARENT:
            assert reaches_owner(name, frozenset()), name


async def total_rows(session: AsyncSession, names: list[str]) -> dict[str, int]:
    found = tables()
    return {
        name: await session.scalar(select(func.count()).select_from(found[name])) or 0
        for name in names
    }


async def test_deleting_the_account_leaves_no_rows_in_tables_owned_through_a_parent(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    via_parent = [name for name, kind in INVENTORY.items() if kind == Ownership.VIA_PARENT]
    token = await sign_in_new_user(client)
    baseline = await total_rows(db_session, via_parent)
    user_id = await populate(client, db_session, token)
    await readable_book(db_session, str(user_id), chapters=(1,))
    populated = await total_rows(db_session, via_parent)

    response = await client.delete(ME_URL, headers=bearer(token))
    after = await total_rows(db_session, via_parent)

    assert response.status_code == 204
    assert populated["book_chapter"] > baseline["book_chapter"]
    assert populated["book_paragraph"] > baseline["book_paragraph"]
    assert populated["study_session_item"] > baseline["study_session_item"]
    assert after == baseline
