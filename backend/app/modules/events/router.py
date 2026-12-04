from fastapi import APIRouter, Depends, status

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import RateLimitedUser, get_rate_limited_user
from app.modules.events.dependencies import EventRecorderDep
from app.modules.events.schemas import ClientEventBatch

router = APIRouter(
    prefix="/events",
    tags=["events"],
    dependencies=[Depends(get_rate_limited_user)],
    responses={401: {"model": ErrorResponse}, 429: {"model": ErrorResponse}},
)


@router.post("", status_code=status.HTTP_204_NO_CONTENT)
async def record_events(
    batch: ClientEventBatch, user: RateLimitedUser, recorder: EventRecorderDep
) -> None:
    await recorder.record_many(user.id, [(event.name, event.payload) for event in batch.events])
