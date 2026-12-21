from datetime import datetime

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models import AuthAttempt


class AuthAttemptRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def lock_key(self, key_hash: str) -> None:
        await self._session.execute(
            select(func.pg_advisory_xact_lock(func.hashtextextended(key_hash, 0)))
        )

    async def attempt_times_since(self, key_hash: str, since: datetime) -> list[datetime]:
        statement = (
            select(AuthAttempt.attempted_at)
            .where(AuthAttempt.key_hash == key_hash, AuthAttempt.attempted_at > since)
            .order_by(AuthAttempt.attempted_at)
        )
        return list(await self._session.scalars(statement))

    async def add(self, key_hash: str, attempted_at: datetime) -> None:
        self._session.add(AuthAttempt(key_hash=key_hash, attempted_at=attempted_at))
        await self._session.flush()

    async def delete_for_key(self, key_hash: str) -> None:
        await self._session.execute(delete(AuthAttempt).where(AuthAttempt.key_hash == key_hash))

    async def delete_older_than(self, attempted_before: datetime) -> None:
        await self._session.execute(
            delete(AuthAttempt).where(AuthAttempt.attempted_at <= attempted_before)
        )
