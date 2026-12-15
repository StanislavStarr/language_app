import pytest
from app.modules.books.enums import BookStatus
from app.modules.books.models import Bookmark
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.books.book_samples import BOOKS_URL, new_headers
from tests.modules.books.bookmark_setup import Reading, Span, paragraph_ids, start_reading
from tests.modules.books.test_reader import readable_book


async def bookmark_rows(session: AsyncSession) -> int:
    return int(await session.scalar(select(func.count()).select_from(Bookmark)) or 0)


async def test_a_bookmark_keeps_the_fragment_the_comment_and_where_it_is(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)

    response = await reading.add(3, (0, 9), "  Come back here  ")

    assert response.status_code == 201
    body = response.json()
    assert body.pop("id")
    assert body.pop("created_at")
    assert body == {
        "paragraph_id": reading.ids[3],
        "char_start": 0,
        "char_end": 9,
        "text": "Paragraph",
        "comment": "Come back here",
        "chapter_index": 1,
        "paragraph_position": 3,
        "progress_percent": 60,
    }


@pytest.mark.parametrize("comment", [None, "", "   "])
async def test_a_bookmark_needs_no_comment(
    client: AsyncClient, db_session: AsyncSession, comment: str | None
) -> None:
    reading = await start_reading(client, db_session)

    response = await reading.add(0, comment=comment)

    assert response.status_code == 201
    assert response.json()["comment"] is None


async def test_the_selection_is_trimmed_to_the_text(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)

    body = (await reading.add(0, (9, 12))).json()

    assert (body["char_start"], body["char_end"], body["text"]) == (10, 12, "0.")


@pytest.mark.parametrize("span", [(0, 500), (9, 10)], ids=["past the end", "blank"])
async def test_a_blank_fragment_or_one_past_the_paragraph_is_rejected(
    client: AsyncClient, db_session: AsyncSession, span: Span
) -> None:
    reading = await start_reading(client, db_session)

    response = await reading.add(0, span)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_bookmark_span"


async def test_a_fragment_longer_than_the_limit_is_rejected(
    client: AsyncClient, db_session: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.modules.books.bookmark_service.MAX_BOOKMARK_CHARS", 4)
    reading = await start_reading(client, db_session)

    response = await reading.add(0, (0, 9))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_bookmark_span"


async def test_a_comment_over_the_limit_is_rejected(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)

    response = await reading.add(0, comment="x" * 301)

    assert response.status_code == 422


async def test_a_bookmark_cannot_overlap_another_one_in_the_paragraph(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)
    await reading.add(0, (2, 6))

    overlapping = await reading.add(0, (5, 9))
    inside = await reading.add(0, (3, 4))
    neighbour = await reading.add(0, (6, 9))
    other_paragraph = await reading.add(1, (2, 6))

    assert (overlapping.status_code, inside.status_code) == (409, 409)
    assert overlapping.json()["error"]["code"] == "bookmark_overlaps"
    assert (neighbour.status_code, other_paragraph.status_code) == (201, 201)


async def test_a_book_holds_a_limited_number_of_bookmarks(
    client: AsyncClient, db_session: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.modules.books.bookmark_service.MAX_BOOKMARKS_PER_BOOK", 2)
    reading = await start_reading(client, db_session)
    await reading.add(0)
    await reading.add(1)

    response = await reading.add(2)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "bookmark_limit_reached"


async def test_the_list_follows_the_order_of_the_text(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)
    await reading.add(4, (0, 9), "last")
    await reading.add(1, (6, 9), "second")
    await reading.add(1, (0, 4), "first")

    body = (await reading.listing()).json()

    assert [item["comment"] for item in body] == ["first", "second", "last"]
    assert [item["chapter_index"] for item in body] == [0, 0, 1]


async def test_bookmarks_belong_to_their_reader(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)
    await reading.add(0)
    stranger = await new_headers(client)

    listing = await reading.listing(stranger)
    creating = await reading.add_as(stranger, reading.ids[0])

    assert (listing.status_code, creating.status_code) == (404, 404)
    assert listing.json()["error"]["code"] == "book_not_found"


async def test_a_demo_book_takes_the_bookmarks_of_every_reader_separately(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    demo = await readable_book(db_session, None)
    reading = Reading(
        client, await new_headers(client), demo, await paragraph_ids(db_session, demo)
    )
    second = await new_headers(client)

    created = await reading.add(0)
    first_list = (await reading.listing()).json()
    second_list = (await reading.listing(second)).json()

    assert created.status_code == 201
    assert (len(first_list), second_list) == (1, [])


async def test_a_paragraph_of_another_book_is_not_found(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)
    other = await readable_book(db_session, None, chapters=(1,))
    foreign = (await paragraph_ids(db_session, other))[0]

    response = await reading.add_to(foreign)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "paragraph_not_found"


async def test_a_book_that_is_still_processing_takes_no_bookmarks(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session, BookStatus.PARSING)

    response = await reading.add(0)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "book_not_ready"


async def test_the_comment_can_be_changed_and_removed(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)
    created = (await reading.add(0, comment="old")).json()
    url = reading.item_url(created["id"])

    changed = await client.patch(url, json={"comment": " new "}, headers=reading.headers)
    cleared = await client.patch(url, json={"comment": None}, headers=reading.headers)

    assert changed.json()["comment"] == "new"
    assert cleared.json()["comment"] is None
    assert cleared.json()["text"] == created["text"]


async def test_clearing_the_comment_must_be_asked_for_explicitly(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)
    created = (await reading.add(0, comment="keep")).json()

    response = await client.patch(reading.item_url(created["id"]), json={}, headers=reading.headers)

    assert response.status_code == 422
    assert (await reading.listing()).json()[0]["comment"] == "keep"


async def test_only_the_owner_changes_or_deletes_a_bookmark(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)
    created = (await reading.add(0)).json()
    url = reading.item_url(created["id"])
    stranger = await new_headers(client)

    patching = await client.patch(url, json={"comment": "x"}, headers=stranger)
    deleting = await client.delete(url, headers=stranger)

    assert (patching.status_code, deleting.status_code) == (404, 404)
    assert await bookmark_rows(db_session) == 1


async def test_a_deleted_bookmark_is_gone(client: AsyncClient, db_session: AsyncSession) -> None:
    reading = await start_reading(client, db_session)
    created = (await reading.add(0)).json()
    url = reading.item_url(created["id"])

    deleted = await client.delete(url, headers=reading.headers)
    again = await client.delete(url, headers=reading.headers)

    assert deleted.status_code == 204
    assert (again.status_code, again.json()["error"]["code"]) == (404, "bookmark_not_found")
    assert await bookmark_rows(db_session) == 0


async def test_deleting_the_book_deletes_its_bookmarks(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)
    await reading.add(0)

    response = await client.delete(f"{BOOKS_URL}/{reading.book.id}", headers=reading.headers)

    assert response.status_code == 204
    assert await bookmark_rows(db_session) == 0


async def test_deleting_the_account_deletes_the_bookmarks(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    reading = await start_reading(client, db_session)
    demo = await readable_book(db_session, None, chapters=(1,))
    await reading.add(0)
    await reading.add_to((await paragraph_ids(db_session, demo))[0])

    response = await client.delete("/api/v1/users/me", headers=reading.headers)

    assert response.status_code == 204
    assert await bookmark_rows(db_session) == 0
