from datetime import timedelta
from uuid import UUID

import pytest
from app.core.config import get_settings
from app.modules.email_codes.code import derive_code
from app.modules.email_codes.enums import EmailCodePurpose
from app.modules.email_codes.models import EmailCode
from app.modules.email_codes.repository import EmailCodeRepository
from app.modules.email_codes.service import EmailCodeService
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_user
from tests.fakes.clock import FakeClock

VERIFY = EmailCodePurpose.VERIFY_EMAIL
RESET = EmailCodePurpose.RESET_PASSWORD
EMAIL = "reader@example.com"


@pytest.fixture
def service(db_session: AsyncSession, clock: FakeClock) -> EmailCodeService:
    return EmailCodeService(
        EmailCodeRepository(db_session), clock, get_settings().jwt_secret.get_secret_value()
    )


async def current_code(session: AsyncSession, code_id: object) -> str:
    stored = await session.get(EmailCode, code_id)
    assert stored is not None
    return derive_code(get_settings().jwt_secret.get_secret_value(), stored.salt)


async def test_the_issued_code_is_six_digits_and_accepted_once(
    service: EmailCodeService, db_session: AsyncSession
) -> None:
    user = await create_user(db_session)
    code_id = await service.issue(user.id, EMAIL, VERIFY)
    code = await current_code(db_session, code_id)

    first = await service.consume_if_valid(user.id, VERIFY, code)
    second = await service.consume_if_valid(user.id, VERIFY, code)

    assert len(code) == 6
    assert code.isdigit()
    assert first
    assert not second


async def test_the_code_is_not_stored_in_the_row(
    service: EmailCodeService, db_session: AsyncSession
) -> None:
    user = await create_user(db_session)
    code_id = await service.issue(user.id, EMAIL, VERIFY)
    code = await current_code(db_session, code_id)

    stored = await db_session.get(EmailCode, code_id)

    assert stored is not None
    assert code not in {stored.salt, stored.email}


async def test_a_code_for_another_purpose_is_rejected(
    service: EmailCodeService, db_session: AsyncSession
) -> None:
    user = await create_user(db_session)
    code = await current_code(db_session, await service.issue(user.id, EMAIL, VERIFY))

    assert not await service.consume_if_valid(user.id, RESET, code)


async def test_a_wrong_code_spends_an_attempt_and_five_attempts_kill_the_code(
    service: EmailCodeService, db_session: AsyncSession
) -> None:
    user = await create_user(db_session)
    code_id = await service.issue(user.id, EMAIL, VERIFY)
    code = await current_code(db_session, code_id)
    wrong = "000000" if code != "000000" else "111111"

    for _ in range(5):
        assert not await service.consume_if_valid(user.id, VERIFY, wrong)
    accepted = await service.consume_if_valid(user.id, VERIFY, code)

    stored = await db_session.get(EmailCode, code_id)
    assert stored is not None
    assert stored.attempts == 5
    assert not accepted


async def test_four_wrong_attempts_leave_the_code_valid(
    service: EmailCodeService, db_session: AsyncSession
) -> None:
    user = await create_user(db_session)
    code = await current_code(db_session, await service.issue(user.id, EMAIL, VERIFY))
    wrong = "000000" if code != "000000" else "111111"

    for _ in range(4):
        await service.consume_if_valid(user.id, VERIFY, wrong)

    assert await service.consume_if_valid(user.id, VERIFY, code)


async def test_the_code_expires_after_fifteen_minutes(
    service: EmailCodeService, db_session: AsyncSession, clock: FakeClock
) -> None:
    user = await create_user(db_session)
    code = await current_code(db_session, await service.issue(user.id, EMAIL, VERIFY))

    clock.advance(timedelta(minutes=15))

    assert not await service.consume_if_valid(user.id, VERIFY, code)


async def test_the_code_is_valid_just_before_expiry(
    service: EmailCodeService, db_session: AsyncSession, clock: FakeClock
) -> None:
    user = await create_user(db_session)
    code = await current_code(db_session, await service.issue(user.id, EMAIL, VERIFY))

    clock.advance(timedelta(minutes=14, seconds=59))

    assert await service.consume_if_valid(user.id, VERIFY, code)


async def test_a_new_code_replaces_the_previous_one(
    service: EmailCodeService, db_session: AsyncSession, clock: FakeClock
) -> None:
    user = await create_user(db_session)
    old = await current_code(db_session, await service.issue(user.id, EMAIL, VERIFY))
    clock.advance(timedelta(seconds=61))
    new = await current_code(db_session, await service.issue(user.id, EMAIL, VERIFY))

    assert old != new
    assert not await service.consume_if_valid(user.id, VERIFY, old)
    assert await service.consume_if_valid(user.id, VERIFY, new)


async def test_a_second_code_within_a_minute_is_not_issued(
    service: EmailCodeService, db_session: AsyncSession, clock: FakeClock
) -> None:
    user = await create_user(db_session)
    await service.issue(user.id, EMAIL, VERIFY)

    clock.advance(timedelta(seconds=59))
    too_soon = await service.issue(user.id, EMAIL, VERIFY)
    clock.advance(timedelta(seconds=2))
    later = await service.issue(user.id, EMAIL, VERIFY)

    assert too_soon is None
    assert later is not None


async def mark_sent(session: AsyncSession, code_id: UUID | None, clock: FakeClock) -> None:
    assert code_id is not None
    stored = await session.get(EmailCode, code_id)
    assert stored is not None
    stored.sent_at = clock()
    await session.flush()


async def test_no_more_than_five_delivered_codes_in_an_hour(
    service: EmailCodeService, db_session: AsyncSession, clock: FakeClock
) -> None:
    user = await create_user(db_session)
    issued = []
    for _ in range(6):
        code_id = await service.issue(user.id, EMAIL, VERIFY)
        issued.append(code_id)
        if code_id is not None:
            await mark_sent(db_session, code_id, clock)
        clock.advance(timedelta(seconds=61))

    clock.advance(timedelta(hours=1))
    after_the_hour = await service.issue(user.id, EMAIL, VERIFY)

    assert [code_id is not None for code_id in issued] == [True] * 5 + [False]
    assert after_the_hour is not None


async def test_codes_that_failed_to_send_do_not_use_up_the_hourly_limit(
    service: EmailCodeService, db_session: AsyncSession, clock: FakeClock
) -> None:
    user = await create_user(db_session)
    for _ in range(7):
        assert await service.issue(user.id, EMAIL, VERIFY) is not None
        clock.advance(timedelta(seconds=61))


async def test_the_limits_are_counted_per_purpose_and_user(
    service: EmailCodeService, db_session: AsyncSession
) -> None:
    first = await create_user(db_session)
    second = await create_user(db_session)
    await service.issue(first.id, EMAIL, VERIFY)

    assert await service.issue(first.id, EMAIL, RESET) is not None
    assert await service.issue(second.id, "other@example.com", VERIFY) is not None


async def test_the_later_code_wins_by_its_own_clock_time(
    service: EmailCodeService, db_session: AsyncSession, clock: FakeClock
) -> None:
    user = await create_user(db_session)
    first = await service.issue(user.id, EMAIL, VERIFY)
    clock.advance(timedelta(seconds=61))
    second = await service.issue(user.id, EMAIL, VERIFY)

    stored_first = await db_session.get(EmailCode, first)
    stored_second = await db_session.get(EmailCode, second)

    assert stored_first is not None
    assert stored_second is not None
    assert stored_second.created_at - stored_first.created_at == timedelta(seconds=61)


async def test_issuing_takes_the_advisory_lock_of_the_user_and_purpose(
    service: EmailCodeService, db_session: AsyncSession
) -> None:
    user = await create_user(db_session)

    await service.issue(user.id, EMAIL, VERIFY)

    held = await db_session.scalar(
        text(
            "SELECT count(*) FROM pg_locks "
            "WHERE locktype = 'advisory' AND pid = pg_backend_pid() AND granted"
        )
    )
    assert held == 1


async def test_failures_across_codes_are_capped_per_hour(
    service: EmailCodeService, db_session: AsyncSession, clock: FakeClock
) -> None:
    user = await create_user(db_session)
    for _ in range(2):
        code_id = await service.issue(user.id, EMAIL, VERIFY)
        for _ in range(5):
            await service.consume_if_valid(user.id, VERIFY, "ZZZZZZ")
        clock.advance(timedelta(seconds=61))
    code = await current_code(db_session, await service.issue(user.id, EMAIL, VERIFY))

    assert code_id is not None
    assert not await service.consume_if_valid(user.id, VERIFY, code)


async def test_the_failure_cap_resets_after_an_hour(
    service: EmailCodeService, db_session: AsyncSession, clock: FakeClock
) -> None:
    user = await create_user(db_session)
    for _ in range(2):
        await service.issue(user.id, EMAIL, VERIFY)
        for _ in range(5):
            await service.consume_if_valid(user.id, VERIFY, "ZZZZZZ")
        clock.advance(timedelta(seconds=61))
    clock.advance(timedelta(hours=1))
    code = await current_code(db_session, await service.issue(user.id, EMAIL, VERIFY))

    assert await service.consume_if_valid(user.id, VERIFY, code)


async def test_codes_older_than_an_hour_are_deleted_when_a_new_one_is_issued(
    service: EmailCodeService, db_session: AsyncSession, clock: FakeClock
) -> None:
    user = await create_user(db_session)
    old = await service.issue(user.id, EMAIL, VERIFY)

    clock.advance(timedelta(hours=1, seconds=1))
    await service.issue(user.id, EMAIL, VERIFY)

    assert await db_session.get(EmailCode, old, populate_existing=True) is None
