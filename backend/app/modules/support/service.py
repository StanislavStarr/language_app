from datetime import datetime

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import Clock
from app.integrations.telegram.provider import TelegramRejectedError, TelegramTransientError
from app.modules.support.constants import PROCESSED_UPDATE_RETENTION
from app.modules.support.exceptions import SupportTemporarilyUnavailableError
from app.modules.support.relay import SupportRelay
from app.modules.support.repository import SupportRepository
from app.modules.support.schemas import TelegramMessage, TelegramUpdate

logger = structlog.get_logger()


class SupportService:
    def __init__(
        self,
        session: AsyncSession,
        repository: SupportRepository,
        relay: SupportRelay,
        clock: Clock,
    ) -> None:
        self._session = session
        self._repository = repository
        self._relay = relay
        self._clock = clock

    async def handle_update(self, update: TelegramUpdate) -> None:
        now = self._clock()
        if not await self._repository.claim_update(update.update_id, now):
            return
        await self._repository.delete_processed_updates_before(now - PROCESSED_UPDATE_RETENTION)
        if update.message is not None:
            await self._relay_safely(update.message, now)
        await self._session.commit()

    async def _relay_safely(self, message: TelegramMessage, now: datetime) -> None:
        try:
            async with self._session.begin_nested():
                await self._relay.relay(message, now)
        except TelegramTransientError as error:
            await self._session.rollback()
            raise SupportTemporarilyUnavailableError from error
        except TelegramRejectedError:
            logger.warning("support_relay_rejected")
            await self._relay.report_rejection(message)
