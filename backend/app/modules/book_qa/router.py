from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import RateLimitedUser, get_rate_limited_user
from app.modules.book_qa.constants import QUESTIONS_PAGE_DEFAULT, QUESTIONS_PAGE_MAX
from app.modules.book_qa.dependencies import BookQuestionServiceDep
from app.modules.book_qa.schemas import QuestionCreate, QuestionResponse

router = APIRouter(
    prefix="/books",
    tags=["book-questions"],
    dependencies=[Depends(get_rate_limited_user)],
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)


@router.post(
    "/{book_id}/questions",
    status_code=status.HTTP_201_CREATED,
    responses={
        403: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        429: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
async def ask_book(
    book_id: UUID,
    payload: QuestionCreate,
    user: RateLimitedUser,
    service: BookQuestionServiceDep,
) -> QuestionResponse:
    return await service.ask(user, book_id, payload)


@router.get("/{book_id}/questions")
async def list_book_questions(
    book_id: UUID,
    user: RateLimitedUser,
    service: BookQuestionServiceDep,
    limit: Annotated[int, Query(ge=1, le=QUESTIONS_PAGE_MAX)] = QUESTIONS_PAGE_DEFAULT,
) -> list[QuestionResponse]:
    return await service.list_questions(user, book_id, limit)
