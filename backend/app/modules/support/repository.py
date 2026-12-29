from datetime import datetime

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.support.models import SupportProcessedUpdate, SupportTicket


class SupportRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def claim_update(self, update_id: int, processed_at: datetime) -> bool:
        statement = (
            insert(SupportProcessedUpdate)
            .values(update_id=update_id, processed_at=processed_at)
            .on_conflict_do_nothing()
            .returning(SupportProcessedUpdate.update_id)
        )
        return await self._session.scalar(statement) is not None

    async def delete_processed_updates_before(self, cutoff: datetime) -> None:
        await self._session.execute(
            delete(SupportProcessedUpdate).where(SupportProcessedUpdate.processed_at < cutoff)
        )

    async def lock_user(self, telegram_user_id: int) -> None:
        key = f"support:{telegram_user_id}"
        await self._session.execute(
            select(func.pg_advisory_xact_lock(func.hashtextextended(key, 0)))
        )

    async def get_by_user(self, telegram_user_id: int) -> SupportTicket | None:
        statement = select(SupportTicket).where(SupportTicket.telegram_user_id == telegram_user_id)
        return await self._session.scalar(statement)

    async def get_by_topic(self, topic_id: int) -> SupportTicket | None:
        statement = select(SupportTicket).where(SupportTicket.topic_id == topic_id)
        return await self._session.scalar(statement)

    async def add(self, ticket: SupportTicket) -> None:
        self._session.add(ticket)
        await self._session.flush()

    async def assign_topic(self, ticket: SupportTicket, topic_id: int) -> None:
        ticket.topic_id = topic_id
        await self._session.flush()

    async def delete_by_topic(self, topic_id: int) -> None:
        await self._session.execute(delete(SupportTicket).where(SupportTicket.topic_id == topic_id))
