from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.book_qa.chunker import SourceParagraph
from app.modules.books.models import BookParagraph


class BookParagraphSource:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def paragraphs(self, book_id: UUID) -> Sequence[SourceParagraph]:
        rows = await self._session.execute(
            select(BookParagraph.chapter_id, BookParagraph.position, BookParagraph.text)
            .where(BookParagraph.book_id == book_id)
            .order_by(BookParagraph.position)
        )
        return [SourceParagraph(chapter, position, text) for chapter, position, text in rows.all()]
