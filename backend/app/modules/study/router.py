from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import RateLimitedUser, get_rate_limited_user
from app.modules.study.dependencies import StudyServiceDep
from app.modules.study.schemas import (
    StudyCompletionResponse,
    StudyProgressResponse,
    StudyProgressUpdate,
    StudySessionCreate,
    StudySessionResponse,
)

router = APIRouter(
    prefix="/study-sessions",
    tags=["study"],
    dependencies=[Depends(get_rate_limited_user)],
    responses={401: {"model": ErrorResponse}, 429: {"model": ErrorResponse}},
)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    responses={404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
async def start_study_session(
    payload: StudySessionCreate, user: RateLimitedUser, service: StudyServiceDep
) -> StudySessionResponse:
    return await service.start(user, payload)


@router.get("/active", responses={404: {"model": ErrorResponse}})
async def active_study_session(
    user: RateLimitedUser, service: StudyServiceDep
) -> StudySessionResponse:
    return await service.active(user)


@router.get("/{session_id}", responses={404: {"model": ErrorResponse}})
async def get_study_session(
    session_id: UUID, user: RateLimitedUser, service: StudyServiceDep
) -> StudySessionResponse:
    return await service.get(user, session_id)


@router.patch(
    "/{session_id}/progress",
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
async def save_study_progress(
    session_id: UUID,
    payload: StudyProgressUpdate,
    user: RateLimitedUser,
    service: StudyServiceDep,
) -> StudyProgressResponse:
    return await service.save_progress(user, session_id, payload)


@router.post(
    "/{session_id}/complete",
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
async def complete_study_session(
    session_id: UUID, user: RateLimitedUser, service: StudyServiceDep
) -> StudyCompletionResponse:
    return await service.complete(user, session_id)


@router.post(
    "/{session_id}/abandon",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"model": ErrorResponse}},
)
async def abandon_study_session(
    session_id: UUID, user: RateLimitedUser, service: StudyServiceDep
) -> None:
    await service.abandon(user, session_id)
