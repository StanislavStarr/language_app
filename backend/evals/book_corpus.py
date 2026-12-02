from collections.abc import Sequence
from dataclasses import dataclass
from uuid import UUID

from app.modules.book_qa.chunker import chunk_tokens
from app.modules.book_qa.models import BookChunk
from app.modules.books.models import Book, BookParagraph
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from evals.dataset import BookKey

BOOK_TITLES: dict[BookKey, str] = {
    "alice": "Alice's Adventures in Wonderland",
    "oz": "The Wonderful Wizard of Oz",
}


class CorpusError(Exception):
    pass


@dataclass(frozen=True, slots=True)
class ResolvedBook:
    id: UUID
    paragraph_count: int


class BookCorpus:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def book(self, key: BookKey) -> ResolvedBook:
        row = (
            await self._session.execute(
                select(Book.id, Book.paragraph_count).where(
                    Book.title == BOOK_TITLES[key], Book.owner_user_id.is_(None)
                )
            )
        ).first()
        if row is None:
            message = f"the demo book {BOOK_TITLES[key]!r} is not in the database"
            raise CorpusError(message)
        return ResolvedBook(row[0], row[1])

    async def position_of(self, book_id: UUID, quote: str) -> int:
        positions = list(
            await self._session.scalars(
                select(BookParagraph.position)
                .where(
                    BookParagraph.book_id == book_id,
                    func.strpos(BookParagraph.text, quote) > 0,
                )
                .order_by(BookParagraph.position)
            )
        )
        if len(positions) != 1:
            message = f"the quote {quote[:60]!r} matches {len(positions)} paragraphs, expected 1"
            raise CorpusError(message)
        return positions[0]

    async def largest_chunk_tokens(self, book_ids: Sequence[UUID]) -> int:
        texts = await self._session.scalars(
            select(BookChunk.text).where(
                BookChunk.book_id.in_(book_ids), BookChunk.start_position < BookChunk.end_position
            )
        )
        return max((chunk_tokens(text) for text in texts), default=0)
