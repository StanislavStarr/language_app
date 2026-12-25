from datetime import UTC, datetime

from app.core.config import Settings
from app.modules.lexicon.ai_access import AiAccess
from app.modules.usage.repository import DailyUsageRepository
from app.modules.usage.service import UsageService
from app.modules.users.enums import UserPlan
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_user
from tests.fakes.fake_ai_provider import FakeAIProvider

NOON = datetime(2026, 3, 10, 12, 0, tzinfo=UTC)


def usage(session: AsyncSession, settings: Settings) -> UsageService:
    return UsageService(session, DailyUsageRepository(session), settings, lambda: NOON)


async def test_the_limit_follows_the_plan_of_the_user(db_session: AsyncSession) -> None:
    free = await create_user(db_session)
    premium = await create_user(db_session)
    settings = Settings(daily_limit_ai_lookup_free=1, daily_limit_ai_lookup_premium=2)
    service = usage(db_session, settings)
    ai = FakeAIProvider()

    first = AiAccess(ai, service, free.id, UserPlan.FREE)
    second = AiAccess(ai, service, free.id, UserPlan.FREE)
    premium_first = AiAccess(ai, service, premium.id, UserPlan.PREMIUM)
    premium_second = AiAccess(ai, service, premium.id, UserPlan.PREMIUM)

    assert await first.provider() is ai
    assert await second.provider() is None
    assert second.limit_exceeded is True
    assert await premium_first.provider() is ai
    assert await premium_second.provider() is ai


async def test_a_plan_without_the_function_gets_no_provider_instead_of_an_error(
    db_session: AsyncSession,
) -> None:
    user = await create_user(db_session)
    service = usage(db_session, Settings(daily_limit_ai_lookup_free=0))
    access = AiAccess(FakeAIProvider(), service, user.id, UserPlan.FREE)

    assert await access.provider() is None
    assert access.limit_exceeded is True
