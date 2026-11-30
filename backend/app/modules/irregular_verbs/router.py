from fastapi import APIRouter, Depends

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import RateLimitedUser, get_rate_limited_user
from app.modules.irregular_verbs.dependencies import IrregularVerbServiceDep
from app.modules.irregular_verbs.schemas import IrregularVerbResponse

router = APIRouter(
    prefix="/irregular-verbs",
    tags=["irregular-verbs"],
    dependencies=[Depends(get_rate_limited_user)],
    responses={401: {"model": ErrorResponse}, 429: {"model": ErrorResponse}},
)


@router.get("")
async def list_irregular_verbs(
    _user: RateLimitedUser, service: IrregularVerbServiceDep
) -> list[IrregularVerbResponse]:
    return await service.list_verbs()
