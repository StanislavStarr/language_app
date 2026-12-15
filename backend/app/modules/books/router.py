from uuid import UUID

from fastapi import APIRouter, Depends, Response, UploadFile, status

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import CurrentUser, RateLimitedUser, get_rate_limited_user
from app.modules.books.constants import COVER_CACHE_CONTROL, COVER_MEDIA_TYPE, MAX_UPLOAD_BODY_BYTES
from app.modules.books.dependencies import BookmarkServiceDep, BookServiceDep, ReaderServiceDep
from app.modules.books.schemas import (
    BookmarkCreate,
    BookmarkResponse,
    BookmarkUpdate,
    BookResponse,
    ChapterResponse,
    ProgressResponse,
    ProgressUpdate,
    TocEntry,
)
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


@router.get(
    "/{book_id}/toc", responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}}
)
async def book_toc(
    book_id: UUID, user: RateLimitedUser, service: ReaderServiceDep
) -> list[TocEntry]:
    return await service.toc(user.id, book_id)


@router.get(
    "/{book_id}/chapters/{chapter_index}",
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
async def book_chapter(
    book_id: UUID, chapter_index: int, user: RateLimitedUser, service: ReaderServiceDep
) -> ChapterResponse:
    return await service.chapter(user.id, book_id, chapter_index)


@router.put(
    "/{book_id}/progress",
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
async def save_progress(
    book_id: UUID, payload: ProgressUpdate, user: RateLimitedUser, service: ReaderServiceDep
) -> ProgressResponse:
    return await service.save_progress(user.id, book_id, payload.paragraph_position)


@router.get("/{book_id}/bookmarks", responses={404: {"model": ErrorResponse}})
async def list_bookmarks(
    book_id: UUID, user: RateLimitedUser, service: BookmarkServiceDep
) -> list[BookmarkResponse]:
    return await service.list_bookmarks(user.id, book_id)


@router.post(
    "/{book_id}/bookmarks",
    status_code=status.HTTP_201_CREATED,
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
async def create_bookmark(
    book_id: UUID, payload: BookmarkCreate, user: RateLimitedUser, service: BookmarkServiceDep
) -> BookmarkResponse:
    return await service.create_bookmark(user.id, book_id, payload)


@router.patch("/{book_id}/bookmarks/{bookmark_id}", responses={404: {"model": ErrorResponse}})
async def update_bookmark(
    book_id: UUID,
    bookmark_id: UUID,
    payload: BookmarkUpdate,
    user: RateLimitedUser,
    service: BookmarkServiceDep,
) -> BookmarkResponse:
    return await service.update_comment(user.id, book_id, bookmark_id, payload.comment)


@router.delete(
    "/{book_id}/bookmarks/{bookmark_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"model": ErrorResponse}},
)
async def delete_bookmark(
    book_id: UUID, bookmark_id: UUID, user: RateLimitedUser, service: BookmarkServiceDep
) -> None:
    await service.delete_bookmark(user.id, book_id, bookmark_id)


cover_router = APIRouter(
    prefix="/books",
    tags=["books"],
    responses={401: {"model": ErrorResponse}},
)


@cover_router.get(
    "/{book_id}/cover",
    response_class=Response,
    responses={200: {"content": {COVER_MEDIA_TYPE: {}}}, 404: {"model": ErrorResponse}},
)
async def book_cover(book_id: UUID, user: CurrentUser, service: BookServiceDep) -> Response:
    content = await service.get_cover(user.id, book_id)
    return Response(
        content=content, media_type=COVER_MEDIA_TYPE, headers={"Cache-Control": COVER_CACHE_CONTROL}
    )
