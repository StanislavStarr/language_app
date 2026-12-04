from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import date

from app.modules.usage.models import AiDailyTokens
from app.modules.usage.token_budget import DailyTokenBudget
from sqlalchemy import delete
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

DAY = date(2026, 3, 10)
LIMIT = 100


def budget_for(session: AsyncSession, today: date = DAY) -> DailyTokenBudget:
    @asynccontextmanager
    async def factory() -> AsyncIterator[AsyncSession]:
        yield session

    return DailyTokenBudget(factory, LIMIT, lambda: today)


async def test_a_fresh_day_has_budget_left(db_session: AsyncSession) -> None:
    await db_session.execute(delete(AiDailyTokens))

    assert not await budget_for(db_session).is_exhausted()


async def test_spending_accumulates_until_the_limit_is_reached(db_session: AsyncSession) -> None:
    await db_session.execute(delete(AiDailyTokens))
    budget = budget_for(db_session)

    await budget.spend(60)
    below = await budget.is_exhausted()
    await budget.spend(40)

    assert not below
    assert await budget.is_exhausted()


async def test_the_next_day_starts_with_a_full_budget(db_session: AsyncSession) -> None:
    await db_session.execute(delete(AiDailyTokens))
    await budget_for(db_session).spend(LIMIT)

    tomorrow = budget_for(db_session, date(2026, 3, 11))

    assert not await tomorrow.is_exhausted()


class BrokenSession:
    async def __aenter__(self) -> "BrokenSession":
        raise SQLAlchemyError("database is down")

    async def __aexit__(self, *_: object) -> None:
        return None


def broken_budget() -> DailyTokenBudget:
    return DailyTokenBudget(BrokenSession, LIMIT, lambda: DAY)  # type: ignore[arg-type]


async def test_an_unreadable_budget_does_not_block_the_ai() -> None:
    assert not await broken_budget().is_exhausted()


async def test_a_failed_spend_is_swallowed() -> None:
    await broken_budget().spend(10)
