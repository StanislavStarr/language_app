from collections.abc import Sequence
from uuid import UUID

from app.modules.book_series.catalog import CatalogBook
from app.modules.books.repository import BookRepository


class SeriesBookCatalog:
    def __init__(self, books: BookRepository) -> None:
        self._books = books

    async def visible_books(
        self, user_id: UUID, book_ids: Sequence[UUID]
    ) -> dict[UUID, CatalogBook]:
        books = await self._books.list_visible_by_ids(user_id, book_ids)
        return {book.id: CatalogBook(book.id, book.title, book.status) for book in books}
