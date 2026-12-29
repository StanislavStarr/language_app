from fastapi import APIRouter, Depends, status

from app.modules.support.dependencies import SupportServiceDep, verify_webhook_secret
from app.modules.support.schemas import TelegramUpdate

router = APIRouter(prefix="/support", tags=["support"])


@router.post(
    "/telegram/webhook",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(verify_webhook_secret)],
    responses={
        403: {"description": "invalid_webhook_secret"},
        404: {"description": "support_disabled"},
        503: {"description": "support_unavailable"},
    },
)
async def receive_telegram_update(update: TelegramUpdate, service: SupportServiceDep) -> None:
    await service.handle_update(update)
