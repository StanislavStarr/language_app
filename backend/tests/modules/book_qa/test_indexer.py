from collections.abc import Sequence
from uuid import UUID

import pytest
from app.integrations.embeddings.provider import EmbeddingProvider, EmbeddingUnavailableError
from app.modules.book_qa.indexer import BookIndexer
from app.modules.book_qa.models import BookChunk
from app.modules.book_qa.repository import ChunkRepository
from app.modules.books.enums import BookFormat, BookStatus
from app.modules.books.models import Book
from app.modules.books.processing import BookProcessing, ProcessingCollaborators
from app.modules.books.processing_repository import BookProcessingRepository
from app.modules.books.text_source import BookParagraphSource
from app.modules.events.recorder import EventRecorder
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_user
from tests.fakes.embeddings import FakeEmbeddingProvider, UnavailableEmbeddings
from tests.fakes.nlp import FakeTextAnalyzer
from tests.fakes.scheduler import RecordingBookScheduler
from tests.modules.books.parsers.book_builders import build_epub, english_paragraphs
from tests.modules.books.processing_setup import FixedSubscription, stored_book

CHAPTERS = [
    ("The Arrival", english_paragraphs(12)),
    ("The Departure", english_paragraphs(3, 5)),
]


def processing(session: AsyncSession, embeddings: EmbeddingProvider | None) -> BookProcessing:
    indexer = (
        BookIndexer(BookParagraphSource(session), ChunkRepository(session), embeddings)
        if embeddings is not None
        else None
    )
    return BookProcessing(
        session,
        BookProcessingRepository(session),
        FakeTextAnalyzer(),
        ProcessingCollaborators(
            RecordingBookScheduler(), EventRecorder(session), indexer, FixedSubscription(True)
        ),
    )


async def parsed_book(
    session: AsyncSession, embeddings: EmbeddingProvider | None
) -> tuple[UUID, BookProcessing]:
    owner = (await create_user(session)).id
    book_id = await stored_book(session, build_epub(CHAPTERS), BookFormat.EPUB, owner)
    service = processing(session, embeddings)
    await service.parse(book_id)
    return book_id, service


async def chunks_of(session: AsyncSession, book_id: UUID) -> list[BookChunk]:
    rows = await session.scalars(
        select(BookChunk).where(BookChunk.book_id == book_id).order_by(BookChunk.start_position)
    )
    return list(rows)


async def test_indexing_stores_embedded_chunks_and_marks_the_book_ready(
    db_session: AsyncSession,
) -> None:
    embeddings = FakeEmbeddingProvider()
    book_id, service = await parsed_book(db_session, embeddings)

    await service.index(book_id)

    chunks = await chunks_of(db_session, book_id)
    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.status == BookStatus.READY
    assert len(chunks) >= 2
    assert len(embeddings.calls) == 1
    assert [chunk.text for chunk in chunks] == [text for call in embeddings.calls for text in call]
    assert all(len(chunk.embedding) == 512 for chunk in chunks)
    assert {chunk.chapter_id for chunk in chunks} != {chunks[0].chapter_id}


async def test_chunks_are_searchable_by_the_generated_text_vector(
    db_session: AsyncSession,
) -> None:
    book_id, service = await parsed_book(db_session, FakeEmbeddingProvider())
    await service.index(book_id)
    [first, *_] = await chunks_of(db_session, book_id)
    word = max(first.text.split(), key=len).strip(".,;").lower()

    found = await db_session.scalars(
        select(BookChunk.id).where(
            BookChunk.search_vector.op("@@")(func.plainto_tsquery("english", word))
        )
    )

    assert first.id in set(found)


async def test_reindexing_replaces_the_chunks_instead_of_duplicating_them(
    db_session: AsyncSession,
) -> None:
    book_id, service = await parsed_book(db_session, FakeEmbeddingProvider())
    await service.index(book_id)
    first = await chunks_of(db_session, book_id)
    indexer = BookIndexer(
        BookParagraphSource(db_session), ChunkRepository(db_session), FakeEmbeddingProvider()
    )

    count = await indexer.index(book_id)

    again = await chunks_of(db_session, book_id)
    assert count == len(first) == len(again)
    assert {chunk.id for chunk in again}.isdisjoint({chunk.id for chunk in first})


async def test_a_failing_embedding_provider_leaves_the_book_indexing_without_chunks(
    db_session: AsyncSession,
) -> None:
    book_id, service = await parsed_book(db_session, UnavailableEmbeddings())

    with pytest.raises(EmbeddingUnavailableError):
        await service.index(book_id)

    await db_session.rollback()
    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.status == BookStatus.INDEXING
    assert await chunks_of(db_session, book_id) == []


async def test_without_embeddings_the_book_still_becomes_ready(db_session: AsyncSession) -> None:
    book_id, service = await parsed_book(db_session, None)

    await service.index(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.status == BookStatus.READY
    assert await chunks_of(db_session, book_id) == []


class TransactionProbe:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self.open_during_embedding: list[bool] = []

    async def embed(self, texts: Sequence[str]) -> list[list[float]]:
        self.open_during_embedding.append(self._session.in_transaction())
        return await FakeEmbeddingProvider().embed(texts)


async def test_no_transaction_or_lock_is_held_while_the_embeddings_are_requested(
    db_session: AsyncSession,
) -> None:
    probe = TransactionProbe(db_session)
    book_id, service = await parsed_book(db_session, probe)
    await db_session.commit()

    await service.index(book_id)

    assert probe.open_during_embedding == [False]
    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.status == BookStatus.READY


async def test_a_book_that_is_not_indexing_any_more_is_left_alone(
    db_session: AsyncSession,
) -> None:
    embeddings = FakeEmbeddingProvider()
    book_id, service = await parsed_book(db_session, embeddings)
    await service.index(book_id)
    embeddings.calls.clear()

    await service.index(book_id)

    assert embeddings.calls == []


async def test_deleting_a_book_deletes_its_chunks(db_session: AsyncSession) -> None:
    book_id, service = await parsed_book(db_session, FakeEmbeddingProvider())
    await service.index(book_id)

    await db_session.execute(delete(Book).where(Book.id == book_id))

    assert await chunks_of(db_session, book_id) == []
