from app.modules.book_qa.models import BookChunk
from app.modules.books.enums import BookFormat
from scripts.reindex_books import reindex_books
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from tests.factories import create_user, make_premium
from tests.fakes.embeddings import FakeEmbeddingProvider, UnavailableEmbeddings
from tests.modules.books.parsers.book_builders import build_epub, english_paragraphs
from tests.modules.books.processing_setup import processing_for, stored_book


async def ready_book(session: AsyncSession, *, subscribed: bool = True) -> None:
    owner = (await create_user(session)).id
    if subscribed:
        await make_premium(session, owner)
    book_id = await stored_book(
        session, build_epub([("One", english_paragraphs(6))]), BookFormat.EPUB, owner
    )
    service, _ = processing_for(session)
    await service.parse(book_id)
    await service.index(book_id)


async def chunk_count(session: AsyncSession) -> int:
    return int(await session.scalar(select(func.count()).select_from(BookChunk)) or 0)


async def test_ready_books_get_chunks_and_a_second_run_changes_nothing(
    db_session: AsyncSession,
) -> None:
    await ready_book(db_session)

    first = await reindex_books(db_session, FakeEmbeddingProvider())
    stored = await chunk_count(db_session)
    second = await reindex_books(db_session, FakeEmbeddingProvider())

    assert (len(first.indexed), first.failed) == (1, [])
    assert stored > 0
    assert len(second.indexed) == 1
    assert await chunk_count(db_session) == stored


async def test_a_failing_provider_is_reported_without_losing_other_data(
    db_session: AsyncSession,
) -> None:
    await ready_book(db_session)

    result = await reindex_books(db_session, UnavailableEmbeddings())

    assert (result.indexed, len(result.failed)) == ([], 1)


async def test_books_of_free_readers_are_not_indexed(db_session: AsyncSession) -> None:
    await ready_book(db_session, subscribed=False)

    result = await reindex_books(db_session, FakeEmbeddingProvider())

    assert (result.indexed, result.failed) == ([], [])
    assert await chunk_count(db_session) == 0
