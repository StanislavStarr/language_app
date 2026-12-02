from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.book_qa.reading import ReadingContext
from app.modules.books.enums import BookStatus
from app.modules.books.exceptions import BookNotFoundError
from app.modules.books.models import BookChapter
from app.modules.books.repository import BookRepository


class BookQaAccess:
    def __init__(self, session: AsyncSession, books: BookRepository) -> None:
        self._session = session
        self._books = books

    async def reading_context(self, user_id: UUID, book_id: UUID) -> ReadingContext:
        book = await self._books.get_visible(book_id, user_id)
        if book is None:
            raise BookNotFoundError(book_id)
        positions = await self._books.progress_positions(user_id, [book_id])
        return ReadingContext(
            book_id=book.id,
            title=book.title,
            ready=book.status == BookStatus.READY,
            position=positions.get(book_id, 0),
        )

    async def chapter_titles(self, chapter_ids: Sequence[int]) -> dict[int, str]:
        rows = await self._session.execute(
            select(BookChapter.id, BookChapter.title).where(BookChapter.id.in_(chapter_ids))
        )
        return dict(rows.all())
