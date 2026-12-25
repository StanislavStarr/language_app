from collections.abc import Callable
from datetime import UTC, datetime
from uuid import UUID

import pytest
from app.core.config import Settings
from app.modules.usage.dependencies import get_usage_service
from app.modules.usage.enums import UsageKind
from app.modules.usage.exceptions import UsageLimitExceededError
from app.modules.usage.repository import DailyUsageRepository
from app.modules.usage.service import UsageService
from app.modules.users.enums import UserPlan
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.lexicon.conftest import install_providers  # noqa: F401


class ExhaustedUsage:
    async def consume(
        self, _user_id: UUID, _plan: UserPlan, kind: UsageKind, _amount: int = 1
    ) -> None:
        raise UsageLimitExceededError(kind, 5, datetime(2026, 1, 2, tzinfo=UTC))


@pytest.fixture
def exhaust_uploads(app: FastAPI) -> Callable[[], None]:
    def exhaust() -> None:
        app.dependency_overrides[get_usage_service] = ExhaustedUsage

    return exhaust


@pytest.fixture
def lift_daily_upload_limit(app: FastAPI, db_session: AsyncSession) -> Callable[[], None]:
    def lift() -> None:
        settings = Settings(daily_limit_book_upload=1000)
        app.dependency_overrides[get_usage_service] = lambda: UsageService(
            db_session, DailyUsageRepository(db_session), settings
        )

    return lift
