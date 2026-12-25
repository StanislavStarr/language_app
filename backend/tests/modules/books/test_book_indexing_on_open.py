from uuid import UUID

from app.modules.books.dependencies import get_book_scheduler
from app.modules.books.enums import BookStatus
from app.modules.books.models import Book
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import make_premium, user_id_of
from tests.fakes.scheduler import FailingIndexScheduler, RecordingBookScheduler
from tests.modules.book_qa.chunk_setup import new_book
from tests.modules.books.book_samples import create_demo_book, new_headers

CHUNKS = [(10, "Alice followed the White Rabbit down the hole.")]


async def open_book(client: AsyncClient, headers: dict[str, str], book_id: UUID) -> int:
    return (await client.get(f"/api/v1/books/{book_id}", headers=headers)).status_code


async def status_of(session: AsyncSession, book_id: UUID) -> BookStatus:
    return (await session.get_one(Book, book_id, populate_existing=True)).status


async def test_a_subscriber_opening_an_unindexed_book_starts_indexing_in_the_background(
    client: AsyncClient, db_session: AsyncSession, book_scheduler: RecordingBookScheduler
) -> None:
    headers = await new_headers(client)
    user_id = await user_id_of(client, headers)
    await make_premium(db_session, user_id)
    book_id = await new_book(db_session, [], owner=user_id)

    assert await open_book(client, headers, book_id) == 200

    assert await status_of(db_session, book_id) == BookStatus.INDEXING
    assert book_scheduler.indexed == [book_id]


async def test_opening_the_book_again_does_not_start_a_second_job(
    client: AsyncClient, db_session: AsyncSession, book_scheduler: RecordingBookScheduler
) -> None:
    headers = await new_headers(client)
    user_id = await user_id_of(client, headers)
    await make_premium(db_session, user_id)
    book_id = await new_book(db_session, [], owner=user_id)

    await open_book(client, headers, book_id)
    await open_book(client, headers, book_id)

    assert book_scheduler.indexed == [book_id]


async def test_a_free_reader_opening_a_book_starts_nothing(
    client: AsyncClient, db_session: AsyncSession, book_scheduler: RecordingBookScheduler
) -> None:
    headers = await new_headers(client)
    book_id = await new_book(db_session, [], owner=await user_id_of(client, headers))

    await open_book(client, headers, book_id)

    assert await status_of(db_session, book_id) == BookStatus.READY
    assert book_scheduler.indexed == []


async def test_an_already_indexed_book_is_left_alone(
    client: AsyncClient, db_session: AsyncSession, book_scheduler: RecordingBookScheduler
) -> None:
    headers = await new_headers(client)
    user_id = await user_id_of(client, headers)
    await make_premium(db_session, user_id)
    book_id = await new_book(db_session, CHUNKS, owner=user_id)

    await open_book(client, headers, book_id)

    assert await status_of(db_session, book_id) == BookStatus.READY
    assert book_scheduler.indexed == []


async def test_a_demo_book_is_never_indexed_by_a_visitor(
    client: AsyncClient, db_session: AsyncSession, book_scheduler: RecordingBookScheduler
) -> None:
    headers = await new_headers(client)
    await make_premium(db_session, await user_id_of(client, headers))
    book = await create_demo_book(db_session, "Demo")

    await open_book(client, headers, book.id)

    assert await status_of(db_session, book.id) == BookStatus.READY
    assert book_scheduler.indexed == []


async def test_when_the_job_cannot_be_queued_the_book_goes_back_to_ready_and_the_next_open_retries(
    client: AsyncClient, app: FastAPI, db_session: AsyncSession
) -> None:
    failing = FailingIndexScheduler()
    app.dependency_overrides[get_book_scheduler] = lambda: failing
    headers = await new_headers(client)
    user_id = await user_id_of(client, headers)
    await make_premium(db_session, user_id)
    book_id = await new_book(db_session, [], owner=user_id)

    await open_book(client, headers, book_id)
    after_failure = await status_of(db_session, book_id)
    await open_book(client, headers, book_id)

    assert after_failure == BookStatus.READY
    assert failing.indexed == [book_id, book_id]


async def test_an_empty_book_is_not_sent_to_indexing(
    client: AsyncClient, db_session: AsyncSession, book_scheduler: RecordingBookScheduler
) -> None:
    headers = await new_headers(client)
    user_id = await user_id_of(client, headers)
    await make_premium(db_session, user_id)
    book_id = await new_book(db_session, [], owner=user_id)
    await db_session.execute(update(Book).where(Book.id == book_id).values(paragraph_count=0))

    await open_book(client, headers, book_id)

    assert await status_of(db_session, book_id) == BookStatus.READY
    assert book_scheduler.indexed == []


async def test_someone_elses_book_is_not_found_and_not_indexed(
    client: AsyncClient, db_session: AsyncSession, book_scheduler: RecordingBookScheduler
) -> None:
    owner = await user_id_of(client, await new_headers(client))
    stranger = await new_headers(client)
    await make_premium(db_session, await user_id_of(client, stranger))
    book_id = await new_book(db_session, [], owner=owner)

    assert await open_book(client, stranger, book_id) == 404
    assert book_scheduler.indexed == []
