from collections.abc import Sequence
from dataclasses import dataclass
from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.book_series.catalog import BookCatalog, CatalogBook
from app.modules.book_series.constants import MAX_SERIES_PER_USER
from app.modules.book_series.exceptions import (
    BookAlreadyInSeriesError,
    SeriesBookNotFoundError,
    SeriesLimitReachedError,
    SeriesNotFoundError,
)
from app.modules.book_series.models import BookSeries
from app.modules.book_series.repository import SeriesRepository
from app.modules.book_series.schemas import SeriesBook, SeriesResponse, SeriesWrite
from app.modules.books.enums import BookStatus


@dataclass(frozen=True, slots=True)
class SeriesVolume:
    book_id: UUID
    title: str
    ready: bool


class SeriesService:
    def __init__(
        self, session: AsyncSession, repository: SeriesRepository, catalog: BookCatalog
    ) -> None:
        self._session = session
        self._repository = repository
        self._catalog = catalog

    async def create(self, user_id: UUID, payload: SeriesWrite) -> SeriesResponse:
        if await self._repository.count_owned(user_id) >= MAX_SERIES_PER_USER:
            raise SeriesLimitReachedError(MAX_SERIES_PER_USER)
        await self._check_books(user_id, payload.book_ids, None)
        series = BookSeries(owner_user_id=user_id, title=payload.title)
        self._repository.add(series)
        await self._session.flush()
        await self._store_books(user_id, series, payload.book_ids, None)
        response = await self._response(user_id, series)
        await self._session.commit()
        return response

    async def update(self, user_id: UUID, series_id: UUID, payload: SeriesWrite) -> SeriesResponse:
        series = await self._require(user_id, series_id)
        await self._check_books(user_id, payload.book_ids, series.id)
        series.title = payload.title
        await self._store_books(user_id, series, payload.book_ids, series.id)
        response = await self._response(user_id, series)
        await self._session.commit()
        return response

    async def get(self, user_id: UUID, series_id: UUID) -> SeriesResponse:
        return await self._response(user_id, await self._require(user_id, series_id))

    async def list_series(self, user_id: UUID) -> list[SeriesResponse]:
        series_list = await self._repository.list_owned(user_id)
        items = await self._repository.items_of([series.id for series in series_list])
        books = await self._catalog.visible_books(user_id, [item.book_id for item in items])
        return [
            to_response(
                series,
                [item.book_id for item in items if item.series_id == series.id],
                books,
            )
            for series in series_list
        ]

    async def delete(self, user_id: UUID, series_id: UUID) -> None:
        series = await self._require(user_id, series_id)
        await self._repository.delete(series)
        await self._session.commit()

    async def earlier_volumes(self, user_id: UUID, book_id: UUID) -> list[SeriesVolume]:
        membership = await self._repository.membership(user_id, book_id)
        if membership is None:
            return []
        items = await self._repository.items_of([membership.series_id])
        earlier = [item.book_id for item in items if item.position < membership.position]
        books = await self._catalog.visible_books(user_id, earlier)
        return [
            SeriesVolume(books[earlier_id].id, books[earlier_id].title, is_ready(books[earlier_id]))
            for earlier_id in earlier
            if earlier_id in books
        ]

    async def _require(self, user_id: UUID, series_id: UUID) -> BookSeries:
        series = await self._repository.get_owned(series_id, user_id)
        if series is None:
            raise SeriesNotFoundError(series_id)
        return series

    async def _check_books(
        self, user_id: UUID, book_ids: Sequence[UUID], series_id: UUID | None
    ) -> None:
        visible = await self._catalog.visible_books(user_id, book_ids)
        missing = next((book_id for book_id in book_ids if book_id not in visible), None)
        if missing is not None:
            raise SeriesBookNotFoundError(missing)
        taken = await self._repository.book_in_other_series(user_id, book_ids, series_id)
        if taken is not None:
            raise BookAlreadyInSeriesError(taken)

    async def _store_books(
        self,
        user_id: UUID,
        series: BookSeries,
        book_ids: Sequence[UUID],
        existing_series_id: UUID | None,
    ) -> None:
        try:
            await self._repository.replace_items(series.id, user_id, book_ids)
            await self._session.flush()
        except IntegrityError:
            await self._session.rollback()
            await self._check_books(user_id, book_ids, existing_series_id)
            raise

    async def _response(self, user_id: UUID, series: BookSeries) -> SeriesResponse:
        items = await self._repository.items_of([series.id])
        books = await self._catalog.visible_books(user_id, [item.book_id for item in items])
        return to_response(series, [item.book_id for item in items], books)


def is_ready(book: CatalogBook) -> bool:
    return book.status == BookStatus.READY


def to_response(
    series: BookSeries, book_ids: Sequence[UUID], books: dict[UUID, CatalogBook]
) -> SeriesResponse:
    return SeriesResponse(
        id=series.id,
        title=series.title,
        books=[
            SeriesBook(id=book.id, title=book.title, status=book.status, volume=volume)
            for volume, book in enumerate(
                (books[book_id] for book_id in book_ids if book_id in books), start=1
            )
        ],
    )
