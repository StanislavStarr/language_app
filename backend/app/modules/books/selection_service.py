from typing import Protocol
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.books.enums import READABLE_STATUSES
from app.modules.books.exceptions import (
    BookNotFoundError,
    BookNotReadyError,
    ParagraphNotFoundError,
)
from app.modules.books.reader_repository import ReaderRepository
from app.modules.books.repository import BookRepository
from app.modules.books.schemas import BookSpan
from app.modules.books.selection import SpanSelection, select_span


class BookSelecting(Protocol):
    async def select(
        self, user_id: UUID, span: BookSpan, context_limit: int, max_words: int | None
    ) -> SpanSelection: ...


class BookSelections:
    def __init__(self, books: BookRepository, reader: ReaderRepository) -> None:
        self._books = books
        self._reader = reader

    async def select(
        self, user_id: UUID, span: BookSpan, context_limit: int, max_words: int | None
    ) -> SpanSelection:
        book = await self._books.get_visible(span.book_id, user_id)
        if book is None:
            raise BookNotFoundError(span.book_id)
        if book.status not in READABLE_STATUSES:
            raise BookNotReadyError(book.id)
        paragraph = await self._reader.find_paragraph(book.id, span.paragraph_id)
        if paragraph is None:
            raise ParagraphNotFoundError(span.paragraph_id)
        return select_span(
            paragraph.text,
            paragraph.sentence_spans,
            span.char_start,
            span.char_end,
            context_limit,
            max_words=max_words,
        )


def build_book_selections(session: AsyncSession) -> BookSelections:
    return BookSelections(BookRepository(session), ReaderRepository(session))
