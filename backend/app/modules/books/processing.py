import asyncio
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.nlp.provider import TextAnalyzer
from app.modules.book_qa.chunker import Chunk
from app.modules.book_qa.repository import ChunkRow
from app.modules.books.constants import MAX_AUTHOR_LENGTH, MAX_TITLE_LENGTH
from app.modules.books.enums import PROCESSED_STATUSES, BookErrorCode, BookFormat, BookStatus
from app.modules.books.models import Book
from app.modules.books.parsers.model import BookParseError, ParsedBook
from app.modules.books.parsers.parse_book import parse_book
from app.modules.books.parsers.sentence_spans import with_sentence_spans
from app.modules.books.processing_repository import BookProcessingRepository
from app.modules.events.enums import EventName
from app.modules.events.recorder import EventRecorder

logger = structlog.get_logger()


class IndexScheduling(Protocol):
    async def schedule_index(self, book_id: UUID) -> bool: ...


class OwnerSubscriptions(Protocol):
    async def has_subscription(self, user_id: UUID) -> bool: ...


class BookIndexing(Protocol):
    async def chunk(self, book_id: UUID) -> list[Chunk]: ...

    async def embed(self, book_id: UUID, chunks: Sequence[Chunk]) -> list[ChunkRow]: ...

    async def store(self, book_id: UUID, rows: Sequence[ChunkRow]) -> None: ...


@dataclass(frozen=True, slots=True)
class Source:
    content: bytes
    format: BookFormat


@dataclass(frozen=True, slots=True)
class ProcessingCollaborators:
    scheduler: IndexScheduling
    events: EventRecorder
    indexer: BookIndexing | None = None
    owners: OwnerSubscriptions | None = None


class BookProcessing:
    def __init__(
        self,
        session: AsyncSession,
        repository: BookProcessingRepository,
        analyzer: TextAnalyzer,
        collaborators: ProcessingCollaborators,
    ) -> None:
        self._session = session
        self._repository = repository
        self._analyzer = analyzer
        self._scheduler = collaborators.scheduler
        self._indexer = collaborators.indexer
        self._owners = collaborators.owners
        self._events = collaborators.events

    async def parse(self, book_id: UUID) -> None:
        source = await self._begin(book_id)
        if source is None:
            return
        try:
            parsed = await asyncio.to_thread(parse_book, source.content, source.format)
            parsed = await with_sentence_spans(parsed, self._analyzer)
        except BookParseError as error:
            await self._fail(book_id, error.code)
            return
        if await self._store(book_id, parsed):
            await self._after_parse(book_id)

    async def index(self, book_id: UUID) -> None:
        rows = await self._prepare_chunks(book_id)
        if rows is None:
            return
        await self._finish(book_id, rows)

    async def _after_parse(self, book_id: UUID) -> None:
        if await self._is_indexed_for_owner(book_id):
            await self._scheduler.schedule_index(book_id)
        else:
            await self._finish(book_id, None)

    async def _is_indexed_for_owner(self, book_id: UUID) -> bool:
        book = await self._repository.get(book_id)
        if book is None or book.owner_user_id is None:
            return True
        if self._owners is None:
            return False
        return await self._owners.has_subscription(book.owner_user_id)

    async def _finish(self, book_id: UUID, rows: Sequence[ChunkRow] | None) -> None:
        book = await self._repository.get_locked(book_id)
        if book is None or book.status != BookStatus.INDEXING:
            await self._session.rollback()
            return
        if rows is not None and self._indexer is not None:
            await self._indexer.store(book_id, rows)
        book.status = BookStatus.READY
        await self._session.commit()
        if book.owner_user_id is not None:
            await self._events.record(
                book.owner_user_id, EventName.BOOK_READY, {"book_id": str(book_id)}
            )

    async def _prepare_chunks(self, book_id: UUID) -> list[ChunkRow] | None:
        book = await self._repository.get(book_id)
        if book is None or book.status != BookStatus.INDEXING:
            await self._session.rollback()
            return None
        if self._indexer is None:
            logger.warning("book_not_indexed", book_id=str(book_id))
            await self._session.rollback()
            return []
        chunks = await self._indexer.chunk(book_id)
        await self._session.rollback()
        return await self._indexer.embed(book_id, chunks)

    async def fail_indexing(self, book_id: UUID) -> None:
        book = await self._repository.get_locked(book_id)
        if book is None or book.status != BookStatus.INDEXING:
            await self._session.rollback()
            return
        book.status = BookStatus.FAILED
        book.error_code = BookErrorCode.PROCESSING_FAILED
        await self._session.commit()
        logger.warning("book_indexing_failed", book_id=str(book_id))

    async def fail_unexpectedly(self, book_id: UUID) -> None:
        await self._fail(book_id, BookErrorCode.PROCESSING_FAILED)

    async def _begin(self, book_id: UUID) -> Source | None:
        book = await self._repository.get_locked(book_id)
        if book is None or book.status == BookStatus.READY:
            await self._session.rollback()
            return None
        if book.status == BookStatus.INDEXING:
            await self._session.rollback()
            await self._after_parse(book_id)
            return None
        book.status = BookStatus.PARSING
        book.error_code = None
        upload = await self._repository.get_upload(book_id)
        source = Source(upload.content, book.format) if upload is not None else None
        await self._session.commit()
        self._session.expunge_all()
        if source is None:
            await self._fail(book_id, BookErrorCode.PROCESSING_FAILED)
        return source

    async def _store(self, book_id: UUID, parsed: ParsedBook) -> bool:
        book = await self._repository.get_locked(book_id)
        if book is None or book.status in PROCESSED_STATUSES:
            await self._session.rollback()
            return False
        await self._repository.replace_content(book_id, parsed)
        await self._repository.replace_cover(book_id, parsed.cover)
        apply_parsed(book, parsed)
        await self._repository.delete_upload(book_id)
        await self._session.commit()
        return True

    async def _fail(self, book_id: UUID, code: BookErrorCode) -> None:
        book = await self._repository.get_locked(book_id)
        if book is None or book.status in PROCESSED_STATUSES:
            await self._session.rollback()
            return
        book.status = BookStatus.FAILED
        book.error_code = code
        await self._session.commit()
        logger.warning("book_processing_failed", book_id=str(book_id), error_code=code.value)


def apply_parsed(book: Book, parsed: ParsedBook) -> None:
    if parsed.title:
        book.title = parsed.title[:MAX_TITLE_LENGTH]
    book.author = parsed.author[:MAX_AUTHOR_LENGTH] if parsed.author else None
    book.chapter_count = len(parsed.chapters)
    book.paragraph_count = parsed.paragraph_count
    book.word_count = parsed.word_count
    book.has_cover = parsed.cover is not None
    book.status = BookStatus.INDEXING
    book.error_code = None
