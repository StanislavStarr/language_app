from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol
from uuid import UUID


@dataclass(frozen=True, slots=True)
class ReadingContext:
    book_id: UUID
    title: str
    ready: bool
    position: int


class BookReading(Protocol):
    async def reading_context(self, user_id: UUID, book_id: UUID) -> ReadingContext: ...

    async def chapter_titles(self, chapter_ids: Sequence[int]) -> dict[int, str]: ...


class Volume(Protocol):
    @property
    def book_id(self) -> UUID: ...

    @property
    def title(self) -> str: ...

    @property
    def ready(self) -> bool: ...


class EarlierVolumes(Protocol):
    async def earlier_volumes(self, user_id: UUID, book_id: UUID) -> Sequence[Volume]: ...
