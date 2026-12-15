from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.books.bookmark_repository import BookmarkRepository, BookmarkView
from app.modules.books.constants import MAX_BOOKMARK_CHARS, MAX_BOOKMARKS_PER_BOOK
from app.modules.books.enums import READABLE_STATUSES
from app.modules.books.exceptions import (
    BookmarkLimitReachedError,
    BookmarkNotFoundError,
    BookmarkOverlapsError,
    BookNotFoundError,
    BookNotReadyError,
    InvalidBookmarkSpanError,
    ParagraphNotFoundError,
)
from app.modules.books.models import Book, Bookmark
from app.modules.books.progress import progress_percent
from app.modules.books.reader_repository import ReaderRepository
from app.modules.books.repository import BookRepository
from app.modules.books.schemas import BookmarkCreate, BookmarkResponse
from app.modules.books.selection import trimmed_bounds


class BookmarkService:
    def __init__(
        self,
        session: AsyncSession,
        books: BookRepository,
        reader: ReaderRepository,
        bookmarks: BookmarkRepository,
    ) -> None:
        self._session = session
        self._books = books
        self._reader = reader
        self._bookmarks = bookmarks

    async def list_bookmarks(self, user_id: UUID, book_id: UUID) -> list[BookmarkResponse]:
        book = await self._require_visible(user_id, book_id)
        views = await self._bookmarks.list_views(user_id, book.id, MAX_BOOKMARKS_PER_BOOK)
        return [_response(view, book.paragraph_count) for view in views]

    async def create_bookmark(
        self, user_id: UUID, book_id: UUID, payload: BookmarkCreate
    ) -> BookmarkResponse:
        book = await self._require_visible(user_id, book_id)
        if book.status not in READABLE_STATUSES:
            raise BookNotReadyError(book.id)
        paragraph = await self._reader.find_paragraph(book.id, payload.paragraph_id)
        if paragraph is None:
            raise ParagraphNotFoundError(payload.paragraph_id)
        start, end = _bookmarked_bounds(paragraph.text, payload.char_start, payload.char_end)
        await self._bookmarks.lock_book_bookmarks(user_id, book.id)
        if await self._bookmarks.count(user_id, book.id) >= MAX_BOOKMARKS_PER_BOOK:
            raise BookmarkLimitReachedError(MAX_BOOKMARKS_PER_BOOK)
        if await self._bookmarks.overlaps(user_id, paragraph.id, start, end):
            raise BookmarkOverlapsError
        bookmark = Bookmark(
            user_id=user_id,
            book_id=book.id,
            paragraph_id=paragraph.id,
            char_start=start,
            char_end=end,
            comment=payload.comment,
        )
        self._bookmarks.add(bookmark)
        await self._session.commit()
        return await self._reload(user_id, book, bookmark.id)

    async def update_comment(
        self, user_id: UUID, book_id: UUID, bookmark_id: UUID, comment: str | None
    ) -> BookmarkResponse:
        book = await self._require_visible(user_id, book_id)
        view = await self._require_view(user_id, book.id, bookmark_id)
        view.bookmark.comment = comment
        await self._session.commit()
        return await self._reload(user_id, book, bookmark_id)

    async def delete_bookmark(self, user_id: UUID, book_id: UUID, bookmark_id: UUID) -> None:
        book = await self._require_visible(user_id, book_id)
        view = await self._require_view(user_id, book.id, bookmark_id)
        await self._bookmarks.delete(view.bookmark)
        await self._session.commit()

    async def _require_visible(self, user_id: UUID, book_id: UUID) -> Book:
        book = await self._books.get_visible(book_id, user_id)
        if book is None:
            raise BookNotFoundError(book_id)
        return book

    async def _require_view(self, user_id: UUID, book_id: UUID, bookmark_id: UUID) -> BookmarkView:
        view = await self._bookmarks.find_view(user_id, book_id, bookmark_id)
        if view is None:
            raise BookmarkNotFoundError(bookmark_id)
        return view

    async def _reload(self, user_id: UUID, book: Book, bookmark_id: UUID) -> BookmarkResponse:
        view = await self._require_view(user_id, book.id, bookmark_id)
        return _response(view, book.paragraph_count)


def _bookmarked_bounds(text: str, char_start: int, char_end: int) -> tuple[int, int]:
    if char_end > len(text):
        raise InvalidBookmarkSpanError(MAX_BOOKMARK_CHARS)
    start, end = trimmed_bounds(text, char_start, char_end)
    if end <= start or end - start > MAX_BOOKMARK_CHARS:
        raise InvalidBookmarkSpanError(MAX_BOOKMARK_CHARS)
    return start, end


def _response(view: BookmarkView, paragraph_count: int) -> BookmarkResponse:
    bookmark = view.bookmark
    return BookmarkResponse(
        id=bookmark.id,
        paragraph_id=bookmark.paragraph_id,
        char_start=bookmark.char_start,
        char_end=bookmark.char_end,
        text=view.paragraph_text[bookmark.char_start : bookmark.char_end],
        comment=bookmark.comment,
        chapter_index=view.chapter_index,
        paragraph_position=view.paragraph_position,
        progress_percent=progress_percent(view.paragraph_position, paragraph_count),
        created_at=bookmark.created_at,
    )
