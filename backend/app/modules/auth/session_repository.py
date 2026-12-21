from datetime import datetime
from uuid import UUID

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models import AuthSession


class AuthSessionRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def add(self, auth_session: AuthSession) -> None:
        self._session.add(auth_session)
        await self._session.flush()

    async def find_by_token_hash(self, token_hash: str) -> AuthSession | None:
        statement = select(AuthSession).where(AuthSession.token_hash == token_hash)
        return await self._session.scalar(statement)

    async def find_by_token_hash_for_update(self, token_hash: str) -> AuthSession | None:
        statement = (
            select(AuthSession).where(AuthSession.token_hash == token_hash).with_for_update()
        )
        return await self._session.scalar(statement)

    async def revoke_family(self, family_id: UUID, revoked_at: datetime) -> None:
        statement = (
            update(AuthSession)
            .where(AuthSession.family_id == family_id, AuthSession.revoked_at.is_(None))
            .values(revoked_at=revoked_at)
        )
        await self._session.execute(statement)

    async def revoke_all_for_user(self, user_id: UUID, revoked_at: datetime) -> None:
        statement = (
            update(AuthSession)
            .where(AuthSession.user_id == user_id, AuthSession.revoked_at.is_(None))
            .values(revoked_at=revoked_at)
        )
        await self._session.execute(statement)

    async def delete_expired_for_user(self, user_id: UUID, expired_before: datetime) -> None:
        statement = delete(AuthSession).where(
            AuthSession.user_id == user_id, AuthSession.expires_at < expired_before
        )
        await self._session.execute(statement)
