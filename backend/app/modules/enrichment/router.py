from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import RateLimitedUser, get_rate_limited_user
from app.modules.enrichment.dependencies import EnrichmentRequestServiceDep
from app.modules.enrichment.schemas import EnrichmentRequestResponse

router = APIRouter(
    prefix="/vocabulary",
    tags=["vocabulary"],
    dependencies=[Depends(get_rate_limited_user)],
    responses={401: {"model": ErrorResponse}, 429: {"model": ErrorResponse}},
)


@router.post(
    "/{item_id}/enrichment",
    status_code=status.HTTP_202_ACCEPTED,
    responses={
        403: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
async def request_enrichment(
    item_id: UUID, user: RateLimitedUser, service: EnrichmentRequestServiceDep
) -> EnrichmentRequestResponse:
    return EnrichmentRequestResponse(enrichment_status=await service.request(user, item_id))
