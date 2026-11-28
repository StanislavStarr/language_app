from uuid import UUID

from fastapi import APIRouter, Depends, Response, UploadFile, status

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import RateLimitedUser, get_rate_limited_user
from app.modules.books.constants import MAX_UPLOAD_BODY_BYTES
from app.modules.books.dependencies import BookServiceDep
from app.modules.books.schemas import BookResponse
from app.modules.books.upload import read_book_file

router = APIRouter(
    prefix="/books",
    tags=["books"],
    dependencies=[Depends(get_rate_limited_user)],
    responses={401: {"model": ErrorResponse}, 429: {"model": ErrorResponse}},
)


@router.get("")
async def list_books(user: RateLimitedUser, service: BookServiceDep) -> list[BookResponse]:
    return await service.list_books(user.id)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    max_body_size=MAX_UPLOAD_BODY_BYTES,
    responses={
        200: {"model": BookResponse},
        409: {"model": ErrorResponse},
        413: {"model": ErrorResponse},
        415: {"model": ErrorResponse},
    },
)
async def upload_book(
    file: UploadFile, user: RateLimitedUser, service: BookServiceDep, response: Response
) -> BookResponse:
    result = await service.upload_book(user.id, await read_book_file(file))
    if not result.created:
        response.status_code = status.HTTP_200_OK
    return result.book


@router.get("/{book_id}", responses={404: {"model": ErrorResponse}})
async def get_book(book_id: UUID, user: RateLimitedUser, service: BookServiceDep) -> BookResponse:
    return await service.get_book(user.id, book_id)


@router.delete(
    "/{book_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
async def delete_book(book_id: UUID, user: RateLimitedUser, service: BookServiceDep) -> None:
    await service.delete_book(user.id, book_id)
