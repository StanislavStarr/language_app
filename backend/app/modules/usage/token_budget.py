from collections.abc import Callable
from contextlib import AbstractAsyncContextManager
from datetime import UTC, date, datetime

import structlog
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.usage.models import AiDailyTokens

logger = structlog.get_logger()

type SessionFactory = Callable[[], AbstractAsyncContextManager[AsyncSession]]


def utc_today() -> date:
    return datetime.now(UTC).date()


class DailyTokenBudget:
    def __init__(
        self, session_factory: SessionFactory, limit: int, today: Callable[[], date] = utc_today
    ) -> None:
        self._session_factory = session_factory
        self._limit = limit
        self._today = today

    async def is_exhausted(self) -> bool:
        try:
            async with self._session_factory() as session:
                spent = await session.scalar(
                    select(AiDailyTokens.tokens).where(AiDailyTokens.day == self._today())
                )
        except SQLAlchemyError:
            logger.warning("ai_token_budget_unreadable")
            return False
        return (spent or 0) >= self._limit

    async def spend(self, tokens: int) -> None:
        statement = (
            insert(AiDailyTokens)
            .values(day=self._today(), tokens=tokens)
            .on_conflict_do_update(
                index_elements=[AiDailyTokens.day],
                set_={"tokens": AiDailyTokens.tokens + tokens},
            )
        )
        try:
            async with self._session_factory() as session:
                await session.execute(statement)
                await session.commit()
        except SQLAlchemyError:
            logger.warning("ai_token_spend_not_recorded", tokens=tokens)
