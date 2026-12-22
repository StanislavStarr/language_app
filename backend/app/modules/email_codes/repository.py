from datetime import datetime
from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.email_codes.enums import EmailCodePurpose
from app.modules.email_codes.models import EmailCode


class EmailCodeRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def add(self, code: EmailCode) -> None:
        self._session.add(code)
        await self._session.flush()

    async def lock_user_purpose(self, user_id: UUID, purpose: EmailCodePurpose) -> None:
        key = f"email-code:{user_id}:{purpose}"
        await self._session.execute(
            select(func.pg_advisory_xact_lock(func.hashtextextended(key, 0)))
        )

    async def failed_attempts_since(
        self, user_id: UUID, purpose: EmailCodePurpose, since: datetime
    ) -> int:
        statement = select(func.coalesce(func.sum(EmailCode.attempts), 0)).where(
            EmailCode.user_id == user_id,
            EmailCode.purpose == purpose,
            EmailCode.created_at > since,
        )
        return int(await self._session.scalar(statement) or 0)

    async def delete_created_before(self, user_id: UUID, created_before: datetime) -> None:
        await self._session.execute(
            delete(EmailCode).where(
                EmailCode.user_id == user_id, EmailCode.created_at <= created_before
            )
        )

    async def mark_sent(self, code_id: UUID, sent_at: datetime) -> None:
        await self._session.execute(
            update(EmailCode).where(EmailCode.id == code_id).values(sent_at=sent_at)
        )

    async def find(self, code_id: UUID) -> EmailCode | None:
        return await self._session.get(EmailCode, code_id)

    async def find_latest_unconsumed_for_update(
        self, user_id: UUID, purpose: EmailCodePurpose
    ) -> EmailCode | None:
        statement = (
            select(EmailCode)
            .where(
                EmailCode.user_id == user_id,
                EmailCode.purpose == purpose,
                EmailCode.consumed_at.is_(None),
            )
            .order_by(EmailCode.created_at.desc())
            .limit(1)
            .with_for_update()
        )
        return await self._session.scalar(statement)

    async def creation_times_since(
        self, user_id: UUID, purpose: EmailCodePurpose, since: datetime
    ) -> list[datetime]:
        statement = (
            select(EmailCode.created_at)
            .where(
                EmailCode.user_id == user_id,
                EmailCode.purpose == purpose,
                EmailCode.created_at > since,
            )
            .order_by(EmailCode.created_at)
        )
        return list(await self._session.scalars(statement))

    async def sent_count_since(
        self, user_id: UUID, purpose: EmailCodePurpose, since: datetime
    ) -> int:
        statement = select(func.count()).where(
            EmailCode.user_id == user_id,
            EmailCode.purpose == purpose,
            EmailCode.sent_at.is_not(None),
            EmailCode.created_at > since,
        )
        return int(await self._session.scalar(statement) or 0)

    async def consume_unconsumed(
        self, user_id: UUID, purpose: EmailCodePurpose, consumed_at: datetime
    ) -> None:
        statement = (
            update(EmailCode)
            .where(
                EmailCode.user_id == user_id,
                EmailCode.purpose == purpose,
                EmailCode.consumed_at.is_(None),
            )
            .values(consumed_at=consumed_at)
        )
        await self._session.execute(statement)
