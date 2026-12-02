from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

from app.modules.books.enums import BookStatus


@dataclass(frozen=True, slots=True)
class CatalogBook:
    id: UUID
    title: str
    status: BookStatus


class BookCatalog(Protocol):
    async def visible_books(
        self, user_id: UUID, book_ids: Sequence[UUID]
    ) -> dict[UUID, CatalogBook]: ...
