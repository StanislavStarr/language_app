from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.errors import ErrorResponse
from app.modules.auth.dependencies import RateLimitedUser, get_rate_limited_user
from app.modules.enrichment.dependencies import EnrichmentRequestServiceDep
from app.modules.enrichment.schemas import (
    EnrichmentRequestResponse,
    EnrichmentStatuses,
    ItemStatuses,
    PreparedForStudy,
    PreparedItem,
    PrepareForStudy,
)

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


@router.post(
    "/prepare-for-study",
    status_code=status.HTTP_202_ACCEPTED,
    responses={
        403: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
    },
)
async def prepare_for_study(
    payload: PrepareForStudy, user: RateLimitedUser, service: EnrichmentRequestServiceDep
) -> PreparedForStudy:
    batch = await service.prepare_for_study(user, payload.target)
    return PreparedForStudy(
        items=[
            PreparedItem(id=item_id, enrichment_status=item_status)
            for item_id, item_status in batch.items
        ],
        limit_reached=batch.limit_reached,
    )


@router.post("/enrichment-statuses", responses={422: {"model": ErrorResponse}})
async def enrichment_statuses(
    payload: EnrichmentStatuses, user: RateLimitedUser, service: EnrichmentRequestServiceDep
) -> ItemStatuses:
    statuses = await service.statuses(user, payload.item_ids)
    return ItemStatuses(
        items=[
            PreparedItem(id=item_id, enrichment_status=item_status)
            for item_id, item_status in statuses
        ]
    )
