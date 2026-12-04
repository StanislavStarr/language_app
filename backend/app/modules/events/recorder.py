from collections.abc import Mapping
from uuid import UUID

import structlog
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.events.enums import EventName
from app.modules.events.models import ProductEvent

logger = structlog.get_logger()

type Payload = Mapping[str, str | int | bool]


class EventRecorder:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def record(
        self, user_id: UUID | None, name: EventName, payload: Payload | None = None
    ) -> None:
        await self.record_many(user_id, [(name, payload or {})])

    async def record_many(
        self, user_id: UUID | None, events: list[tuple[EventName, Payload]]
    ) -> None:
        try:
            self._session.add_all(
                ProductEvent(user_id=user_id, name=name.value, payload=dict(payload))
                for name, payload in events
            )
            await self._session.commit()
        except SQLAlchemyError:
            await self._session.rollback()
            logger.warning("product_event_not_recorded", names=[name.value for name, _ in events])
