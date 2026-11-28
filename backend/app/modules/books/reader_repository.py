from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.books.models import BookChapter, BookParagraph, ReadingProgress
from app.modules.books.schemas import TocEntry


class ReaderRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_toc(self, book_id: UUID) -> list[TocEntry]:
        rows = await self._session.execute(
            select(
                BookChapter.chapter_index,
                BookChapter.title,
                func.min(BookParagraph.position),
                func.count(BookParagraph.id),
            )
            .join(BookParagraph, BookParagraph.chapter_id == BookChapter.id)
            .where(BookChapter.book_id == book_id)
            .group_by(BookChapter.id)
            .order_by(BookChapter.chapter_index)
        )
        return [
            TocEntry(chapter_index=index, title=title, start_position=start, paragraph_count=count)
            for index, title, start, count in rows.all()
        ]

    async def find_chapter(self, book_id: UUID, chapter_index: int) -> BookChapter | None:
        return await self._session.scalar(
            select(BookChapter).where(
                BookChapter.book_id == book_id, BookChapter.chapter_index == chapter_index
            )
        )

    async def find_paragraph(self, book_id: UUID, paragraph_id: int) -> BookParagraph | None:
        return await self._session.scalar(
            select(BookParagraph).where(
                BookParagraph.id == paragraph_id, BookParagraph.book_id == book_id
            )
        )

    async def list_paragraphs(self, chapter_id: int) -> list[BookParagraph]:
        rows = await self._session.scalars(
            select(BookParagraph)
            .where(BookParagraph.chapter_id == chapter_id)
            .order_by(BookParagraph.position)
        )
        return list(rows)

    async def save_progress(self, user_id: UUID, book_id: UUID, position: int) -> None:
        statement = insert(ReadingProgress).values(
            user_id=user_id, book_id=book_id, paragraph_position=position
        )
        await self._session.execute(
            statement.on_conflict_do_update(
                index_elements=[ReadingProgress.user_id, ReadingProgress.book_id],
                set_={"paragraph_position": position, "updated_at": func.now()},
            )
        )
