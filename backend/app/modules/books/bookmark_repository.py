from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.books.models import BookChapter, Bookmark, BookParagraph


@dataclass(frozen=True, slots=True)
class BookmarkView:
    bookmark: Bookmark
    paragraph_position: int
    paragraph_text: str
    chapter_index: int


def _view_statement() -> Select[Bookmark, int, str, int]:
    return (
        select(Bookmark, BookParagraph.position, BookParagraph.text, BookChapter.chapter_index)
        .join(BookParagraph, BookParagraph.id == Bookmark.paragraph_id)
        .join(BookChapter, BookChapter.id == BookParagraph.chapter_id)
    )


class BookmarkRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def lock_book_bookmarks(self, user_id: UUID, book_id: UUID) -> None:
        await self._session.execute(
            select(
                func.pg_advisory_xact_lock(
                    func.hashtextextended(f"bookmark:{user_id}:{book_id}", 0)
                )
            )
        )

    async def list_views(self, user_id: UUID, book_id: UUID, limit: int) -> list[BookmarkView]:
        rows = await self._session.execute(
            _view_statement()
            .where(Bookmark.user_id == user_id, Bookmark.book_id == book_id)
            .order_by(BookParagraph.position, Bookmark.char_start)
            .limit(limit)
        )
        return [BookmarkView(*row) for row in rows]

    async def find_view(
        self, user_id: UUID, book_id: UUID, bookmark_id: UUID
    ) -> BookmarkView | None:
        row = (
            await self._session.execute(
                _view_statement().where(
                    Bookmark.id == bookmark_id,
                    Bookmark.user_id == user_id,
                    Bookmark.book_id == book_id,
                )
            )
        ).first()
        return None if row is None else BookmarkView(*row)

    async def count(self, user_id: UUID, book_id: UUID) -> int:
        total = await self._session.scalar(
            select(func.count())
            .select_from(Bookmark)
            .where(Bookmark.user_id == user_id, Bookmark.book_id == book_id)
        )
        return total or 0

    async def overlaps(self, user_id: UUID, paragraph_id: int, start: int, end: int) -> bool:
        found = await self._session.scalar(
            select(Bookmark.id)
            .where(
                Bookmark.user_id == user_id,
                Bookmark.paragraph_id == paragraph_id,
                Bookmark.char_start < end,
                Bookmark.char_end > start,
            )
            .limit(1)
        )
        return found is not None

    def add(self, bookmark: Bookmark) -> None:
        self._session.add(bookmark)

    async def delete(self, bookmark: Bookmark) -> None:
        await self._session.delete(bookmark)
