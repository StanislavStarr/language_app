from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.book_series.models import BookSeries, BookSeriesItem


class SeriesRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def count_owned(self, owner_user_id: UUID) -> int:
        return (
            await self._session.scalar(
                select(func.count())
                .select_from(BookSeries)
                .where(BookSeries.owner_user_id == owner_user_id)
            )
            or 0
        )

    async def list_owned(self, owner_user_id: UUID) -> list[BookSeries]:
        rows = await self._session.scalars(
            select(BookSeries)
            .where(BookSeries.owner_user_id == owner_user_id)
            .order_by(BookSeries.created_at, BookSeries.id)
        )
        return list(rows)

    async def get_owned(self, series_id: UUID, owner_user_id: UUID) -> BookSeries | None:
        return await self._session.scalar(
            select(BookSeries).where(
                BookSeries.id == series_id, BookSeries.owner_user_id == owner_user_id
            )
        )

    async def items_of(self, series_ids: Sequence[UUID]) -> list[BookSeriesItem]:
        if not series_ids:
            return []
        rows = await self._session.scalars(
            select(BookSeriesItem)
            .where(BookSeriesItem.series_id.in_(series_ids))
            .order_by(BookSeriesItem.series_id, BookSeriesItem.position)
        )
        return list(rows)

    async def book_in_other_series(
        self, owner_user_id: UUID, book_ids: Sequence[UUID], series_id: UUID | None
    ) -> UUID | None:
        statement = select(BookSeriesItem.book_id).where(
            BookSeriesItem.owner_user_id == owner_user_id, BookSeriesItem.book_id.in_(book_ids)
        )
        if series_id is not None:
            statement = statement.where(BookSeriesItem.series_id != series_id)
        return await self._session.scalar(statement.limit(1))

    async def membership(self, owner_user_id: UUID, book_id: UUID) -> BookSeriesItem | None:
        return await self._session.scalar(
            select(BookSeriesItem).where(
                BookSeriesItem.owner_user_id == owner_user_id, BookSeriesItem.book_id == book_id
            )
        )

    def add(self, series: BookSeries) -> None:
        self._session.add(series)

    async def replace_items(
        self, series_id: UUID, owner_user_id: UUID, book_ids: Sequence[UUID]
    ) -> None:
        await self._session.execute(
            delete(BookSeriesItem).where(BookSeriesItem.series_id == series_id)
        )
        self._session.add_all(
            BookSeriesItem(
                series_id=series_id, book_id=book_id, owner_user_id=owner_user_id, position=index
            )
            for index, book_id in enumerate(book_ids)
        )

    async def delete(self, series: BookSeries) -> None:
        await self._session.delete(series)
