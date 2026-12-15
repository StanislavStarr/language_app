from typing import TypedDict
from uuid import UUID

from sqlalchemy import delete, insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.books.models import Book, BookChapter, BookCover, BookParagraph, BookUpload
from app.modules.books.parsers.model import ParsedBook

INSERT_BATCH_SIZE = 1000


class ParagraphRow(TypedDict):
    book_id: UUID
    chapter_id: int
    position: int
    text: str
    sentence_spans: list[int]


class BookProcessingRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get(self, book_id: UUID) -> Book | None:
        return await self._session.get(Book, book_id, populate_existing=True)

    async def get_locked(self, book_id: UUID) -> Book | None:
        return await self._session.get(Book, book_id, populate_existing=True, with_for_update=True)

    async def get_upload(self, book_id: UUID) -> BookUpload | None:
        return await self._session.get(BookUpload, book_id)

    async def delete_upload(self, book_id: UUID) -> None:
        await self._session.execute(delete(BookUpload).where(BookUpload.book_id == book_id))

    async def replace_cover(self, book_id: UUID, content: bytes | None) -> None:
        await self._session.execute(delete(BookCover).where(BookCover.book_id == book_id))
        if content is not None:
            self._session.add(BookCover(book_id=book_id, content=content))

    async def replace_content(self, book_id: UUID, parsed: ParsedBook) -> None:
        await self._session.execute(delete(BookChapter).where(BookChapter.book_id == book_id))
        if not parsed.chapters:
            return
        chapter_ids = list(
            await self._session.scalars(
                insert(BookChapter).returning(BookChapter.id, sort_by_parameter_order=True),
                [
                    {"book_id": book_id, "chapter_index": index, "title": chapter.title}
                    for index, chapter in enumerate(parsed.chapters)
                ],
            )
        )
        flat = [
            (chapter_id, paragraph)
            for chapter_id, chapter in zip(chapter_ids, parsed.chapters, strict=True)
            for paragraph in chapter.paragraphs
        ]
        rows: list[ParagraphRow] = [
            {
                "book_id": book_id,
                "chapter_id": chapter_id,
                "position": position,
                "text": paragraph.text,
                "sentence_spans": list(paragraph.sentence_spans),
            }
            for position, (chapter_id, paragraph) in enumerate(flat)
        ]
        for start in range(0, len(rows), INSERT_BATCH_SIZE):
            await self._session.execute(
                insert(BookParagraph), rows[start : start + INSERT_BATCH_SIZE]
            )
