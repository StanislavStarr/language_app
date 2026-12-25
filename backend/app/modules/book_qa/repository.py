from collections.abc import Sequence
from typing import TypedDict
from uuid import UUID

from sqlalchemy import ColumnElement, and_, delete, exists, func, insert, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.book_qa.constants import INSERT_BATCH_SIZE
from app.modules.book_qa.models import BookChunk, BookQuestion
from app.modules.book_qa.search_types import ChunkHit, SearchScope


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

    async def exists(self, book_id: UUID) -> bool:
        return bool(
            await self._session.scalar(select(exists().where(BookChunk.book_id == book_id)))
        )

    async def vector_ids(
        self, scopes: Sequence[SearchScope], embedding: Sequence[float], limit: int
    ) -> list[int]:
        if not scopes:
            return []
        rows = await self._session.scalars(
            select(BookChunk.id)
            .where(_within(scopes))
            .order_by(BookChunk.embedding.cosine_distance(list(embedding)), BookChunk.id)
            .limit(limit)
        )
        return list(rows)

    async def text_ids(self, scopes: Sequence[SearchScope], query: str, limit: int) -> list[int]:
        if not scopes:
            return []
        tsquery = func.websearch_to_tsquery("english", query)
        rows = await self._session.scalars(
            select(BookChunk.id)
            .where(_within(scopes), BookChunk.search_vector.op("@@")(tsquery))
            .order_by(func.ts_rank_cd(BookChunk.search_vector, tsquery).desc(), BookChunk.id)
            .limit(limit)
        )
        return list(rows)

    async def hits(self, chunk_ids: Sequence[int]) -> dict[int, ChunkHit]:
        rows = await self._session.scalars(select(BookChunk).where(BookChunk.id.in_(chunk_ids)))
        return {
            chunk.id: ChunkHit(
                id=chunk.id,
                book_id=chunk.book_id,
                chapter_id=chunk.chapter_id,
                start_position=chunk.start_position,
                end_position=chunk.end_position,
                text=chunk.text,
            )
            for chunk in rows
        }


def _within(scopes: Sequence[SearchScope]) -> ColumnElement[bool]:
    return or_(
        *(
            and_(BookChunk.book_id == scope.book_id, BookChunk.end_position <= scope.max_position)
            for scope in scopes
        )
    )


class QuestionRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def add(self, question: BookQuestion) -> None:
        self._session.add(question)

    async def latest(self, user_id: UUID, book_id: UUID, limit: int) -> list[BookQuestion]:
        rows = await self._session.scalars(
            select(BookQuestion)
            .where(BookQuestion.user_id == user_id, BookQuestion.book_id == book_id)
            .order_by(BookQuestion.created_at.desc(), BookQuestion.id)
            .limit(limit)
        )
        return list(rows)
