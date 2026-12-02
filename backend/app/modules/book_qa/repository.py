from collections.abc import Sequence
from typing import TypedDict
from uuid import UUID

from sqlalchemy import delete, func, insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.book_qa.constants import INSERT_BATCH_SIZE
from app.modules.book_qa.models import BookChunk


class ChunkRow(TypedDict):
    book_id: UUID
    chapter_id: int
    start_position: int
    end_position: int
    text: str
    embedding: list[float]


class ChunkRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def replace_chunks(self, book_id: UUID, rows: Sequence[ChunkRow]) -> None:
        await self._session.execute(delete(BookChunk).where(BookChunk.book_id == book_id))
        for start in range(0, len(rows), INSERT_BATCH_SIZE):
            await self._session.execute(
                insert(BookChunk), list(rows[start : start + INSERT_BATCH_SIZE])
            )

    async def count(self, book_id: UUID) -> int:
        return (
            await self._session.scalar(
                select(func.count()).select_from(BookChunk).where(BookChunk.book_id == book_id)
            )
            or 0
        )
