from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol
from uuid import UUID


@dataclass(frozen=True, slots=True)
class ReadingContext:
    book_id: UUID
    ready: bool
    position: int


class BookReading(Protocol):
    async def reading_context(self, user_id: UUID, book_id: UUID) -> ReadingContext: ...

    async def chapter_titles(self, chapter_ids: Sequence[int]) -> dict[int, str]: ...
