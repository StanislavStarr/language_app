from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.books.enums import READABLE_STATUSES
from app.modules.books.exceptions import (
    BookNotFoundError,
    BookNotReadyError,
    ChapterNotFoundError,
    InvalidProgressPositionError,
)
from app.modules.books.models import Book
from app.modules.books.progress import progress_percent
from app.modules.books.reader_repository import ReaderRepository
from app.modules.books.repository import BookRepository
from app.modules.books.schemas import (
    ChapterResponse,
    ParagraphResponse,
    ProgressResponse,
    TocEntry,
)


class ReaderService:
    def __init__(
        self, session: AsyncSession, books: BookRepository, reader: ReaderRepository
    ) -> None:
        self._session = session
        self._books = books
        self._reader = reader

    async def toc(self, user_id: UUID, book_id: UUID) -> list[TocEntry]:
        book = await self._require_readable(user_id, book_id)
        return await self._reader.list_toc(book.id)

    async def chapter(self, user_id: UUID, book_id: UUID, chapter_index: int) -> ChapterResponse:
        book = await self._require_readable(user_id, book_id)
        chapter = await self._reader.find_chapter(book.id, chapter_index)
        if chapter is None:
            raise ChapterNotFoundError(chapter_index)
        paragraphs = await self._reader.list_paragraphs(chapter.id)
        return ChapterResponse(
            chapter_index=chapter.chapter_index,
            title=chapter.title,
            paragraphs=[
                ParagraphResponse(id=item.id, position=item.position, text=item.text)
                for item in paragraphs
            ],
        )

    async def save_progress(
        self, user_id: UUID, book_id: UUID, paragraph_position: int
    ) -> ProgressResponse:
        book = await self._require_readable(user_id, book_id)
        if paragraph_position >= book.paragraph_count:
            raise InvalidProgressPositionError(paragraph_position, book.paragraph_count)
        await self._reader.save_progress(user_id, book.id, paragraph_position)
        await self._session.commit()
        return ProgressResponse(
            paragraph_position=paragraph_position,
            progress_percent=progress_percent(paragraph_position, book.paragraph_count),
        )

    async def _require_readable(self, user_id: UUID, book_id: UUID) -> Book:
        book = await self._books.get_visible(book_id, user_id)
        if book is None:
            raise BookNotFoundError(book_id)
        if book.status not in READABLE_STATUSES:
            raise BookNotReadyError(book_id)
        return book
