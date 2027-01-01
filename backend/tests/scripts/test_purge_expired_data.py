from datetime import UTC, datetime, timedelta

from app.modules.auth.models import AuthAttempt, AuthSession
from app.modules.email_codes.enums import EmailCodePurpose
from app.modules.email_codes.models import EmailCode
from app.modules.events.models import ProductEvent
from app.modules.usage.enums import UsageKind
from app.modules.usage.models import DailyUsage
from scripts.purge_expired_data import (
    DAILY_USAGE_RETENTION,
    EMAIL_CODE_RETENTION,
    EXPIRED_SESSION_GRACE,
    LOGIN_ATTEMPT_RETENTION,
    PRODUCT_EVENT_RETENTION,
    parse_arguments,
    purge_expired_data,
    render,
)
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from tests.factories import create_user

NOW = datetime(2027, 3, 1, 12, 0, tzinfo=UTC)
MARGIN = timedelta(hours=1)


async def remaining(session: AsyncSession, table: type[object]) -> int:
    return await session.scalar(select(func.count()).select_from(table)) or 0


async def add_two_generations(session: AsyncSession) -> None:
    user = await create_user(session)
    for age, tag in (
        (EXPIRED_SESSION_GRACE + MARGIN, "old"),
        (EXPIRED_SESSION_GRACE - MARGIN, "new"),
    ):
        session.add(
            AuthSession(
                user_id=user.id,
                family_id=user.id,
                token_hash=tag,
                last_used_at=NOW - age,
                expires_at=NOW - age,
            )
        )
    for age in (EMAIL_CODE_RETENTION + MARGIN, EMAIL_CODE_RETENTION - MARGIN):
        session.add(
            EmailCode(
                user_id=user.id,
                email="a@example.com",
                purpose=EmailCodePurpose.VERIFY_EMAIL,
                salt="s",
                expires_at=NOW - age,
                created_at=NOW - age,
            )
        )
    for age in (LOGIN_ATTEMPT_RETENTION + MARGIN, LOGIN_ATTEMPT_RETENTION - MARGIN):
        session.add(AuthAttempt(key_hash="k", attempted_at=NOW - age))
    for age in (PRODUCT_EVENT_RETENTION + MARGIN, PRODUCT_EVENT_RETENTION - MARGIN):
        session.add(ProductEvent(user_id=user.id, name="word_tapped", created_at=NOW - age))
    for extra in (timedelta(days=1), timedelta(days=-1)):
        session.add(
            DailyUsage(
                user_id=user.id,
                day=(NOW - DAILY_USAGE_RETENTION - extra).date(),
                kind=UsageKind.BOOK_UPLOAD,
                count=1,
            )
        )
    await session.flush()


async def test_only_data_past_its_retention_period_is_deleted(db_session: AsyncSession) -> None:
    await add_two_generations(db_session)

    counts = await purge_expired_data(db_session, NOW, dry_run=False)

    assert counts == {
        "auth_session": 1,
        "email_code": 1,
        "auth_attempt": 1,
        "product_event": 1,
        "daily_usage": 1,
    }
    for table in (AuthSession, EmailCode, AuthAttempt, ProductEvent, DailyUsage):
        assert await remaining(db_session, table) == 1


async def test_dry_run_counts_without_deleting(db_session: AsyncSession) -> None:
    await add_two_generations(db_session)

    counts = await purge_expired_data(db_session, NOW, dry_run=True)

    assert sum(counts.values()) == 5
    for table in (AuthSession, EmailCode, AuthAttempt, ProductEvent, DailyUsage):
        assert await remaining(db_session, table) == 2


async def test_a_second_run_finds_nothing(db_session: AsyncSession) -> None:
    await add_two_generations(db_session)
    await purge_expired_data(db_session, NOW, dry_run=False)

    counts = await purge_expired_data(db_session, NOW, dry_run=False)

    assert sum(counts.values()) == 0


def test_the_script_only_counts_unless_asked_to_delete() -> None:
    assert parse_arguments([]).delete is False
    assert parse_arguments(["--delete"]).delete is True
    assert render({"email_code": 2}, dry_run=True) == "would delete email_code: 2\n"
    assert render({"email_code": 2}, dry_run=False) == "deleted email_code: 2\n"
