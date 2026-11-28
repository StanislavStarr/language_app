import asyncio
from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.nlp.provider import TextAnalyzer
from app.modules.books.constants import MAX_AUTHOR_LENGTH, MAX_TITLE_LENGTH
from app.modules.books.enums import PROCESSED_STATUSES, BookErrorCode, BookFormat, BookStatus
from app.modules.books.models import Book
from app.modules.books.parsers.model import BookParseError, ParsedBook
from app.modules.books.parsers.parse_book import parse_book
from app.modules.books.parsers.sentence_spans import with_sentence_spans
from app.modules.books.processing_repository import BookProcessingRepository

logger = structlog.get_logger()


class IndexScheduling(Protocol):
    async def schedule_index(self, book_id: UUID) -> None: ...


@dataclass(frozen=True, slots=True)
class Source:
    content: bytes
    format: BookFormat


class BookProcessing:
    def __init__(
        self,
        session: AsyncSession,
        repository: BookProcessingRepository,
        analyzer: TextAnalyzer,
        scheduler: IndexScheduling,
    ) -> None:
        self._session = session
        self._repository = repository
        self._analyzer = analyzer
        self._scheduler = scheduler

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
            await self._scheduler.schedule_index(book_id)

    async def index(self, book_id: UUID) -> None:
        book = await self._repository.get_locked(book_id)
        if book is None or book.status != BookStatus.INDEXING:
            await self._session.rollback()
            return
        book.status = BookStatus.READY
        await self._session.commit()

    async def fail_unexpectedly(self, book_id: UUID) -> None:
        await self._fail(book_id, BookErrorCode.PROCESSING_FAILED)

    async def _begin(self, book_id: UUID) -> Source | None:
        book = await self._repository.get_locked(book_id)
        if book is None or book.status == BookStatus.READY:
            await self._session.rollback()
            return None
        if book.status == BookStatus.INDEXING:
            await self._session.rollback()
            await self._scheduler.schedule_index(book_id)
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
    book.status = BookStatus.INDEXING
    book.error_code = None
