from dataclasses import dataclass
from uuid import UUID

from app.modules.books.enums import BookStatus
from app.modules.books.models import Book, BookParagraph
from httpx import AsyncClient, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.books.book_samples import BOOKS_URL, new_headers
from tests.modules.books.test_reader import my_id, readable_book

type Span = tuple[int, int]


async def paragraph_ids(session: AsyncSession, book: Book) -> list[int]:
    rows = await session.scalars(
        select(BookParagraph.id)
        .where(BookParagraph.book_id == book.id)
        .order_by(BookParagraph.position)
    )
    return list(rows)


@dataclass(frozen=True, slots=True)
class Reading:
    client: AsyncClient
    headers: dict[str, str]
    book: Book
    ids: list[int]

    @property
    def url(self) -> str:
        return f"{BOOKS_URL}/{self.book.id}/bookmarks"

    def item_url(self, bookmark_id: str | UUID) -> str:
        return f"{self.url}/{bookmark_id}"

    async def add(self, index: int, span: Span = (0, 9), comment: str | None = None) -> Response:
        return await self.add_to(self.ids[index], span, comment)

    async def add_to(
        self, paragraph_id: int, span: Span = (0, 9), comment: str | None = None
    ) -> Response:
        return await self.add_as(self.headers, paragraph_id, span, comment)

    async def add_as(
        self,
        headers: dict[str, str],
        paragraph_id: int,
        span: Span = (0, 9),
        comment: str | None = None,
    ) -> Response:
        body = {
            "paragraph_id": paragraph_id,
            "char_start": span[0],
            "char_end": span[1],
            "comment": comment,
        }
        return await self.client.post(self.url, json=body, headers=headers)

    async def listing(self, headers: dict[str, str] | None = None) -> Response:
        return await self.client.get(self.url, headers=headers or self.headers)


async def start_reading(
    client: AsyncClient,
    session: AsyncSession,
    status: BookStatus = BookStatus.READY,
    chapters: tuple[int, ...] = (2, 3),
) -> Reading:
    headers = await new_headers(client)
    book = await readable_book(session, await my_id(client, headers), status, chapters)
    return Reading(client, headers, book, await paragraph_ids(session, book))
