from fastapi import APIRouter, Depends

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import RateLimitedUser, get_rate_limited_user
from app.modules.phrasal_verbs.dependencies import PhrasalVerbServiceDep
from app.modules.phrasal_verbs.schemas import PhrasalVerbResponse

router = APIRouter(
    prefix="/phrasal-verbs",
    tags=["phrasal-verbs"],
    dependencies=[Depends(get_rate_limited_user)],
    responses={401: {"model": ErrorResponse}, 429: {"model": ErrorResponse}},
)


@router.get("")
async def list_phrasal_verbs(
    _user: RateLimitedUser, service: PhrasalVerbServiceDep
) -> list[PhrasalVerbResponse]:
    return await service.list_verbs()
