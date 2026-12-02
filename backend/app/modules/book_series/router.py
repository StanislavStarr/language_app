from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import RateLimitedUser, get_rate_limited_user
from app.modules.book_series.dependencies import SeriesServiceDep
from app.modules.book_series.schemas import SeriesResponse, SeriesWrite

router = APIRouter(
    prefix="/book-series",
    tags=["book-series"],
    dependencies=[Depends(get_rate_limited_user)],
    responses={401: {"model": ErrorResponse}, 429: {"model": ErrorResponse}},
)


@router.get("")
async def list_series(user: RateLimitedUser, service: SeriesServiceDep) -> list[SeriesResponse]:
    return await service.list_series(user.id)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
async def create_series(
    payload: SeriesWrite, user: RateLimitedUser, service: SeriesServiceDep
) -> SeriesResponse:
    return await service.create(user.id, payload)


@router.get("/{series_id}", responses={404: {"model": ErrorResponse}})
async def get_series(
    series_id: UUID, user: RateLimitedUser, service: SeriesServiceDep
) -> SeriesResponse:
    return await service.get(user.id, series_id)


@router.put(
    "/{series_id}", responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}}
)
async def update_series(
    series_id: UUID, payload: SeriesWrite, user: RateLimitedUser, service: SeriesServiceDep
) -> SeriesResponse:
    return await service.update(user.id, series_id, payload)


@router.delete(
    "/{series_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"model": ErrorResponse}},
)
async def delete_series(series_id: UUID, user: RateLimitedUser, service: SeriesServiceDep) -> None:
    await service.delete(user.id, series_id)
