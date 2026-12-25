from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.books.enums import BookStatus
from app.modules.books.models import Book, BookCover, BookUpload, ReadingProgress


def visible_to(user_id: UUID) -> ColumnElement[bool]:
    shared = Book.owner_user_id.is_(None) & (Book.status == BookStatus.READY)
    return (Book.owner_user_id == user_id) | shared


class BookRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def lock_user_uploads(self, user_id: UUID) -> None:
        await self._session.execute(
            select(func.pg_advisory_xact_lock(func.hashtextextended(f"book_upload:{user_id}", 0)))
        )

    async def find_by_hash(self, owner_user_id: UUID, file_sha256: str) -> Book | None:
        return await self._session.scalar(
            select(Book).where(Book.owner_user_id == owner_user_id, Book.file_sha256 == file_sha256)
        )

    async def find_demo_by_hash(self, file_sha256: str) -> Book | None:
        return await self._session.scalar(
            select(Book).where(Book.owner_user_id.is_(None), Book.file_sha256 == file_sha256)
        )

    async def count_owned(self, owner_user_id: UUID) -> int:
        total = await self._session.scalar(
            select(func.count()).select_from(Book).where(Book.owner_user_id == owner_user_id)
        )
        return total or 0

    async def get_visible(self, book_id: UUID, user_id: UUID) -> Book | None:
        return await self._session.scalar(
            select(Book).where(
                Book.id == book_id,
                visible_to(user_id),
            )
        )

    async def get_owned_for_update(self, book_id: UUID, owner_user_id: UUID) -> Book | None:
        return await self._session.scalar(
            select(Book)
            .where(Book.id == book_id, Book.owner_user_id == owner_user_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )

    async def list_visible_by_ids(self, user_id: UUID, book_ids: Sequence[UUID]) -> list[Book]:
        if not book_ids:
            return []
        rows = await self._session.scalars(
            select(Book).where(Book.id.in_(book_ids), visible_to(user_id))
        )
        return list(rows)

    async def list_visible(self, user_id: UUID, limit: int) -> list[Book]:
        rows = await self._session.scalars(
            select(Book)
            .where(visible_to(user_id))
            .order_by(Book.owner_user_id.is_(None), Book.created_at.desc(), Book.id)
            .limit(limit)
        )
        return list(rows)

    async def progress_positions(self, user_id: UUID, book_ids: list[UUID]) -> dict[UUID, int]:
        if not book_ids:
            return {}
        rows = await self._session.execute(
            select(ReadingProgress.book_id, ReadingProgress.paragraph_position).where(
                ReadingProgress.user_id == user_id, ReadingProgress.book_id.in_(book_ids)
            )
        )
        return dict(rows.all())

    async def reading_states(
        self, user_id: UUID, book_ids: list[UUID]
    ) -> dict[UUID, tuple[int, datetime]]:
        if not book_ids:
            return {}
        rows = await self._session.execute(
            select(
                ReadingProgress.book_id,
                ReadingProgress.paragraph_position,
                ReadingProgress.updated_at,
            ).where(ReadingProgress.user_id == user_id, ReadingProgress.book_id.in_(book_ids))
        )
        return {book_id: (position, read_at) for book_id, position, read_at in rows.all()}

    async def get_cover(self, book_id: UUID) -> bytes | None:
        return await self._session.scalar(
            select(BookCover.content).where(BookCover.book_id == book_id)
        )

    def add(self, book: Book, upload: BookUpload) -> None:
        self._session.add(book)
        self._session.add(upload)

    async def delete(self, book: Book) -> None:
        await self._session.delete(book)
