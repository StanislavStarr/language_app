from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True, slots=True)
class SearchScope:
    book_id: UUID
    max_position: int


@dataclass(frozen=True, slots=True)
class ChunkHit:
    id: int
    book_id: UUID
    chapter_id: int
    start_position: int
    end_position: int
    text: str


@dataclass(frozen=True, slots=True)
class SearchParams:
    vector_candidates: int
    fts_candidates: int
    rrf_k: int
    top_k: int
