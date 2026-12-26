from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True, slots=True)
class ChosenWords:
    item_ids: tuple[UUID, ...]


@dataclass(frozen=True, slots=True)
class NextWords:
    count: int
    collection_id: UUID | None
