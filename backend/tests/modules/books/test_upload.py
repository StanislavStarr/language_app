from collections.abc import Callable

import pytest
from app.modules.books.constants import MAX_BOOK_FILE_BYTES, MAX_BOOKS_PER_USER
from app.modules.books.models import Book, BookUpload, ReadingProgress
from app.modules.usage.models import DailyUsage
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.books.book_samples import (
    FB2,
    TXT,
    corrupt_deflate_epub,
    encrypted_epub,
    epub_bytes,
    new_headers,
    upload,
)


async def uploads_spent(session: AsyncSession) -> int:
    return int(await session.scalar(select(func.coalesce(func.sum(DailyUsage.count), 0))) or 0)


@pytest.mark.parametrize(
    ("sample", "book_format", "title"),
    [
        (("Pride and Prejudice.epub", epub_bytes()), "epub", "Pride and Prejudice"),
        (("novel.fb2", FB2), "fb2", "novel"),
        (("story.TXT", TXT), "txt", "story"),
    ],
)
async def test_a_valid_book_is_stored_for_later_processing(
    client: AsyncClient,
    db_session: AsyncSession,
    sample: tuple[str, bytes],
    book_format: str,
    title: str,
) -> None:
    name, content = sample
    headers = await new_headers(client)

    response = await upload(client, headers, name, content)

    body = response.json()
    assert response.status_code == 201
    assert (body["title"], body["format"], body["status"]) == (title, book_format, "uploaded")
    assert body["is_demo"] is False
    assert body["progress_percent"] == 0
    stored = (await db_session.scalars(select(BookUpload))).one()
    assert stored.content == content
    assert await uploads_spent(db_session) == 1


@pytest.mark.parametrize(
    ("name", "content"),
    [
        ("book.pdf", b"%PDF-1.4 text"),
        ("book.epub", b"just some text"),
        ("book.epub", epub_bytes(mimetype=None)),
        ("book.epub", epub_bytes(mimetype=b"application/zip")),
        ("book.epub", b"PK\x03\x04 truncated zip"),
        ("book.epub", corrupt_deflate_epub()),
        ("book.epub", encrypted_epub()),
        ("book.fb2", b"\xff\xfe\x00\x01 not xml at all"),
        ("book.fb2", b"<html><body>no fiction book here</body></html>"),
        ("book.txt", b"binary \x00\x01\x02 data"),
        ("book.txt", b"   \n  "),
        ("book.txt", b""),
        ("noextension", TXT),
    ],
)
async def test_a_file_that_is_not_a_supported_book_is_rejected_without_spending_the_quota(
    client: AsyncClient, db_session: AsyncSession, name: str, content: bytes
) -> None:
    headers = await new_headers(client)

    response = await upload(client, headers, name, content)

    assert response.status_code == 415
    assert response.json()["error"]["code"] == "unsupported_book_format"
    assert await uploads_spent(db_session) == 0
    assert (await db_session.scalars(select(Book))).all() == []
    assert (await db_session.scalars(select(BookUpload))).all() == []


async def test_a_file_must_match_its_extension(client: AsyncClient) -> None:
    headers = await new_headers(client)

    assert (await upload(client, headers, "book.fb2", epub_bytes())).status_code == 415
    assert (await upload(client, headers, "book.epub", FB2)).status_code == 415


@pytest.mark.parametrize("encoding", ["utf-8", "utf-16", "cp1251"])
async def test_text_in_common_encodings_is_accepted(client: AsyncClient, encoding: str) -> None:
    headers = await new_headers(client)
    text = "Глава первая. Это был ясный холодный день.\n" * 20

    response = await upload(client, headers, "old.txt", text.encode(encoding))

    assert response.status_code == 201


async def test_the_size_limit_is_exact(client: AsyncClient) -> None:
    headers = await new_headers(client)
    at_limit = b"a" * MAX_BOOK_FILE_BYTES
    over_limit = b"a" * (MAX_BOOK_FILE_BYTES + 1)

    accepted = await upload(client, headers, "big.txt", at_limit)
    rejected = await upload(client, headers, "bigger.txt", over_limit)

    assert accepted.status_code == 201
    assert rejected.status_code == 413
    assert rejected.json()["error"]["code"] == "file_too_large"


async def test_a_huge_body_is_stopped_before_it_is_read(client: AsyncClient) -> None:
    headers = await new_headers(client)

    response = await upload(client, headers, "huge.txt", b"a" * (MAX_BOOK_FILE_BYTES + 200_000))

    assert response.status_code == 413


async def test_the_same_file_returns_the_existing_book_and_costs_nothing(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    first = await upload(client, headers, "a.txt", TXT)

    second = await upload(client, headers, "renamed.txt", TXT)

    assert (first.status_code, second.status_code) == (201, 200)
    assert second.json()["id"] == first.json()["id"]
    assert (await db_session.scalars(select(Book))).all().__len__() == 1
    assert await uploads_spent(db_session) == 1


async def test_two_users_can_upload_the_same_file(client: AsyncClient) -> None:
    first = await upload(client, await new_headers(client), "a.txt", TXT)
    second = await upload(client, await new_headers(client), "a.txt", TXT)

    assert (first.status_code, second.status_code) == (201, 201)
    assert first.json()["id"] != second.json()["id"]


async def test_a_user_cannot_keep_more_books_than_the_limit(
    client: AsyncClient, lift_daily_upload_limit: Callable[[], None]
) -> None:
    lift_daily_upload_limit()
    headers = await new_headers(client)
    for number in range(MAX_BOOKS_PER_USER):
        created = await upload(client, headers, f"b{number}.txt", TXT + str(number).encode())
        assert created.status_code == 201

    response = await upload(client, headers, "extra.txt", TXT + b"extra")
    repeat = await upload(client, headers, "again.txt", TXT + b"0")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "book_limit_reached"
    assert repeat.status_code == 200


async def test_the_daily_upload_limit_is_reported(
    client: AsyncClient, exhaust_uploads: Callable[[], None], db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    exhaust_uploads()

    response = await upload(client, headers, "a.txt", TXT)

    assert response.status_code == 429
    assert response.json()["error"]["code"] == "usage_limit_exceeded"
    assert (await db_session.scalars(select(Book))).all() == []


async def test_uploading_requires_authentication(client: AsyncClient) -> None:
    response = await client.post("/api/v1/books", files={"file": ("a.txt", TXT)})

    assert response.status_code == 401


async def test_a_request_without_a_file_is_invalid(client: AsyncClient) -> None:
    headers = await new_headers(client)

    response = await client.post("/api/v1/books", headers=headers)

    assert response.status_code == 422


async def test_a_refused_upload_leaves_nothing_behind(
    client: AsyncClient, exhaust_uploads: Callable[[], None], db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    exhaust_uploads()

    await upload(client, headers, "a.txt", TXT)

    assert (await db_session.scalars(select(BookUpload))).all() == []


async def test_a_duplicate_reports_the_reading_progress(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    first = (await upload(client, headers, "a.txt", TXT)).json()
    me = (await client.get("/api/v1/users/me", headers=headers)).json()
    book = await db_session.get_one(Book, first["id"])
    book.paragraph_count = 100
    db_session.add(ReadingProgress(user_id=me["id"], book_id=book.id, paragraph_position=40))
    await db_session.flush()

    second = await upload(client, headers, "a.txt", TXT)

    assert second.json()["progress_percent"] == 40
