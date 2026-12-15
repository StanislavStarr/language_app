from uuid import UUID

from app.modules.books.enums import BookFormat, BookStatus
from app.modules.books.models import Book, BookCover
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_user
from tests.modules.books.book_samples import BOOKS_URL, create_demo_book, new_headers
from tests.modules.books.parsers.book_builders import (
    EpubCover,
    base64_of,
    build_epub,
    build_fb2,
    english_paragraphs,
)
from tests.modules.books.parsers.cover_images import decoded, image_bytes
from tests.modules.books.processing_setup import processing_for, stored_book

CHAPTERS = [("One", english_paragraphs(6)), ("Two", english_paragraphs(6, 2))]
JPEG = image_bytes((300, 450))


async def cover_rows(session: AsyncSession) -> int:
    return int(await session.scalar(select(func.count()).select_from(BookCover)) or 0)


async def owned_book(
    client: AsyncClient, session: AsyncSession, *, with_cover: bool
) -> tuple[dict[str, str], Book]:
    headers = await new_headers(client)
    me = (await client.get("/api/v1/users/me", headers=headers)).json()
    book = Book(
        owner_user_id=UUID(me["id"]),
        title="Covered",
        format=BookFormat.EPUB,
        status=BookStatus.READY,
        file_sha256="c" * 64,
        has_cover=with_cover,
    )
    session.add(book)
    await session.flush()
    if with_cover:
        session.add(BookCover(book_id=book.id, content=JPEG))
        await session.flush()
    return headers, book


async def test_processing_stores_the_cover_of_an_epub_and_marks_the_book(
    db_session: AsyncSession,
) -> None:
    owner = (await create_user(db_session)).id
    book_id = await stored_book(
        db_session,
        build_epub(CHAPTERS, cover=EpubCover(image_bytes((1200, 1800)))),
        BookFormat.EPUB,
        owner,
    )
    service, _ = processing_for(db_session)

    await service.parse(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    cover = await db_session.get_one(BookCover, book_id)
    assert book.has_cover is True
    assert decoded(cover.content).format == "JPEG"
    assert len(cover.content) < 60 * 1024


async def test_processing_stores_the_cover_of_an_fb2(db_session: AsyncSession) -> None:
    owner = (await create_user(db_session)).id
    book_id = await stored_book(
        db_session,
        build_fb2(CHAPTERS, cover=("image/jpeg", base64_of(image_bytes((900, 1400))))),
        BookFormat.FB2,
        owner,
    )
    service, _ = processing_for(db_session)

    await service.parse(book_id)

    assert (await db_session.get_one(Book, book_id, populate_existing=True)).has_cover is True
    assert await cover_rows(db_session) == 1


async def test_a_book_without_a_usable_cover_is_still_processed(db_session: AsyncSession) -> None:
    owner = (await create_user(db_session)).id
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS, cover=EpubCover(b"garbage")), BookFormat.EPUB, owner
    )
    service, scheduler = processing_for(db_session)

    await service.parse(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert (book.status, book.has_cover) == (BookStatus.INDEXING, False)
    assert await cover_rows(db_session) == 0
    assert scheduler.indexed == [book_id]


async def test_the_book_list_says_whether_a_book_has_a_cover(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, _ = await owned_book(client, db_session, with_cover=True)

    books = (await client.get(BOOKS_URL, headers=headers)).json()

    assert [book["has_cover"] for book in books] == [True]


async def test_the_cover_is_served_as_a_cacheable_jpeg(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await owned_book(client, db_session, with_cover=True)

    response = await client.get(f"{BOOKS_URL}/{book.id}/cover", headers=headers)

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/jpeg"
    assert response.headers["cache-control"] == "private, max-age=86400"
    assert response.content == JPEG


async def test_a_book_without_a_cover_answers_not_found(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await owned_book(client, db_session, with_cover=False)

    response = await client.get(f"{BOOKS_URL}/{book.id}/cover", headers=headers)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "book_cover_not_found"


async def test_the_cover_of_another_users_book_is_not_found(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    _, book = await owned_book(client, db_session, with_cover=True)
    stranger = await new_headers(client)

    response = await client.get(f"{BOOKS_URL}/{book.id}/cover", headers=stranger)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "book_not_found"


async def test_a_demo_book_cover_is_visible_to_everyone(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    demo = await create_demo_book(db_session, "Demo")
    demo.has_cover = True
    db_session.add(BookCover(book_id=demo.id, content=JPEG))
    await db_session.flush()
    headers = await new_headers(client)

    response = await client.get(f"{BOOKS_URL}/{demo.id}/cover", headers=headers)

    assert response.status_code == 200
    assert response.content == JPEG


async def test_the_cover_needs_a_signed_in_user(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    _, book = await owned_book(client, db_session, with_cover=True)

    response = await client.get(f"{BOOKS_URL}/{book.id}/cover")

    assert response.status_code == 401


async def test_a_page_of_covers_is_not_stopped_by_the_request_rate_limit(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await owned_book(client, db_session, with_cover=True)

    statuses = {
        (await client.get(f"{BOOKS_URL}/{book.id}/cover", headers=headers)).status_code
        for _ in range(70)
    }

    assert statuses == {200}


async def test_parsing_again_without_a_cover_removes_the_old_one(
    db_session: AsyncSession,
) -> None:
    owner = (await create_user(db_session)).id
    book_id = await stored_book(db_session, build_epub(CHAPTERS), BookFormat.EPUB, owner)
    db_session.add(BookCover(book_id=book_id, content=JPEG))
    await db_session.flush()
    service, _ = processing_for(db_session)

    await service.parse(book_id)

    assert await cover_rows(db_session) == 0
    assert (await db_session.get_one(Book, book_id, populate_existing=True)).has_cover is False


async def test_deleting_the_book_deletes_its_cover(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await owned_book(client, db_session, with_cover=True)

    deleted = await client.delete(f"{BOOKS_URL}/{book.id}", headers=headers)

    assert deleted.status_code == 204
    assert await cover_rows(db_session) == 0
