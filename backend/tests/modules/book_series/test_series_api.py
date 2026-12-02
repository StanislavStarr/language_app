from collections.abc import Sequence
from uuid import UUID, uuid4

import pytest
from app.modules.book_series.constants import MAX_BOOKS_PER_SERIES, MAX_SERIES_PER_USER
from app.modules.book_series.repository import SeriesRepository
from app.modules.books.models import Book
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.book_qa.chunk_setup import new_book
from tests.modules.book_qa.question_setup import user_id_of
from tests.modules.book_series.series_setup import SERIES_URL, write_series
from tests.modules.books.book_samples import new_headers


async def own_books(
    client: AsyncClient, session: AsyncSession, headers: dict[str, str], titles: list[str]
) -> list[UUID]:
    user_id = await user_id_of(client, headers)
    return [await new_book(session, [], owner=user_id, title=title) for title in titles]


async def test_a_series_keeps_the_order_of_its_volumes(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    first, second, third = await own_books(client, db_session, headers, ["One", "Two", "Three"])

    response = await write_series(client, headers, "  Trilogy ", [second, third, first])

    body = response.json()
    assert response.status_code == 201
    assert body["title"] == "Trilogy"
    assert [(book["volume"], book["title"]) for book in body["books"]] == [
        (1, "Two"),
        (2, "Three"),
        (3, "One"),
    ]
    assert {book["status"] for book in body["books"]} == {"ready"}


async def test_series_are_listed_and_read_only_by_their_owner(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    stranger = await new_headers(client)
    first, second = await own_books(client, db_session, headers, ["One", "Two"])
    created = (await write_series(client, headers, "Mine", [first, second])).json()

    mine = await client.get(SERIES_URL, headers=headers)
    theirs = await client.get(SERIES_URL, headers=stranger)
    read_by_stranger = await client.get(f"{SERIES_URL}/{created['id']}", headers=stranger)

    assert [item["id"] for item in mine.json()] == [created["id"]]
    assert theirs.json() == []
    assert read_by_stranger.status_code == 404
    assert read_by_stranger.json()["error"]["code"] == "series_not_found"


async def test_replacing_a_series_changes_its_name_order_and_volumes(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    first, second, third = await own_books(client, db_session, headers, ["One", "Two", "Three"])
    series_id = (await write_series(client, headers, "Old", [first, second])).json()["id"]

    response = await write_series(client, headers, "New", [third, second], series_id)

    assert response.status_code == 200
    assert [book["title"] for book in response.json()["books"]] == ["Three", "Two"]
    assert response.json()["title"] == "New"
    again = await client.get(f"{SERIES_URL}/{series_id}", headers=headers)
    assert [book["id"] for book in again.json()["books"]] == [str(third), str(second)]


async def test_a_series_can_be_saved_again_with_the_same_books(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    first, second = await own_books(client, db_session, headers, ["One", "Two"])
    series_id = (await write_series(client, headers, "S", [first, second])).json()["id"]

    response = await write_series(client, headers, "S", [second, first], series_id)

    assert response.status_code == 200
    assert response.json()["books"][0]["id"] == str(second)


async def test_a_book_belongs_to_at_most_one_series(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    first, second, third = await own_books(client, db_session, headers, ["One", "Two", "Three"])
    await write_series(client, headers, "A", [first, second])

    created = await write_series(client, headers, "B", [second, third])
    other = (await write_series(client, headers, "C", [third])).json()["id"]
    updated = await write_series(client, headers, "C", [third, first], other)

    for response in (created, updated):
        assert response.status_code == 409
        assert response.json()["error"]["code"] == "book_already_in_series"


async def test_books_of_another_reader_do_not_exist_but_demo_books_can_be_used(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    stranger = await new_headers(client)
    foreign = (await own_books(client, db_session, stranger, ["Private"]))[0]
    demo = await new_book(db_session, [], title="Demo")

    refused = await write_series(client, headers, "S", [foreign])
    unknown = await write_series(client, headers, "S", [uuid4()])
    allowed = await write_series(client, headers, "S", [demo])

    assert (refused.status_code, unknown.status_code, allowed.status_code) == (404, 404, 201)
    assert refused.json()["error"]["code"] == "book_not_found"


async def test_two_readers_can_each_have_a_series_with_the_same_demo_book(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    demo = await new_book(db_session, [], title="Demo")

    results = [
        (await write_series(client, await new_headers(client), "S", [demo])).status_code
        for _ in range(2)
    ]

    assert results == [201, 201]


@pytest.mark.parametrize("title", ["", "   ", "x" * 101])
async def test_a_series_needs_a_title_of_reasonable_length(
    client: AsyncClient, db_session: AsyncSession, title: str
) -> None:
    headers = await new_headers(client)
    [book] = await own_books(client, db_session, headers, ["One"])

    assert (await write_series(client, headers, title, [book])).status_code == 422


async def test_a_series_needs_distinct_books_within_the_limit(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    [book] = await own_books(client, db_session, headers, ["One"])

    empty = await write_series(client, headers, "S", [])
    twice = await write_series(client, headers, "S", [book, book])
    many = await write_series(
        client, headers, "S", [uuid4() for _ in range(MAX_BOOKS_PER_SERIES + 1)]
    )

    assert [empty.status_code, twice.status_code, many.status_code] == [422, 422, 422]


async def test_the_number_of_series_is_limited(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    books = await own_books(
        client, db_session, headers, [f"Book {n}" for n in range(MAX_SERIES_PER_USER + 1)]
    )
    for book in books[:MAX_SERIES_PER_USER]:
        assert (await write_series(client, headers, "S", [book])).status_code == 201

    response = await write_series(client, headers, "S", [books[-1]])

    assert (response.status_code, response.json()["error"]["code"]) == (409, "series_limit_reached")


async def test_deleting_a_series_frees_its_books(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    first, second = await own_books(client, db_session, headers, ["One", "Two"])
    series_id = (await write_series(client, headers, "A", [first, second])).json()["id"]

    deleted = await client.delete(f"{SERIES_URL}/{series_id}", headers=headers)
    again = await client.delete(f"{SERIES_URL}/{series_id}", headers=headers)
    reused = await write_series(client, headers, "B", [first])

    assert (deleted.status_code, again.status_code, reused.status_code) == (204, 404, 201)


async def test_a_deleted_book_leaves_its_series(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    first, second = await own_books(client, db_session, headers, ["One", "Two"])
    series_id = (await write_series(client, headers, "A", [first, second])).json()["id"]

    await client.delete(f"/api/v1/books/{first}", headers=headers)
    db_session.expire_all()

    series = (await client.get(f"{SERIES_URL}/{series_id}", headers=headers)).json()
    assert [book["id"] for book in series["books"]] == [str(second)]
    assert await db_session.get(Book, first) is None


async def test_a_conflict_found_only_when_saving_names_the_conflicting_book(
    client: AsyncClient,
    db_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    headers = await new_headers(client)
    first, second, third = await own_books(client, db_session, headers, ["One", "Two", "Three"])
    await write_series(client, headers, "A", [second])
    original = SeriesRepository.book_in_other_series
    calls = 0

    async def blind_first_time(
        self: SeriesRepository, owner: UUID, book_ids: Sequence[UUID], series_id: UUID | None
    ) -> UUID | None:
        nonlocal calls
        calls += 1
        if calls == 1:
            return None
        return await original(self, owner, book_ids, series_id)

    monkeypatch.setattr(SeriesRepository, "book_in_other_series", blind_first_time)

    response = await write_series(client, headers, "B", [first, third, second])

    assert response.status_code == 409
    assert response.json()["error"]["details"] == {"book_id": str(second)}
