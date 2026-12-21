from datetime import timedelta
from uuid import UUID

import pytest
from app.core.config import get_settings
from app.core.job_runtime import installed_runtime
from app.integrations.email.provider import TransientEmailError
from app.modules.email_codes.code import derive_code
from app.modules.email_codes.delivery import EmailCodeDelivery
from app.modules.email_codes.enums import EmailCodePurpose
from app.modules.email_codes.jobs import send_email_code
from app.modules.email_codes.models import EmailCode
from app.modules.email_codes.repository import EmailCodeRepository
from app.modules.email_codes.service import EmailCodeService
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_user
from tests.fakes.clock import FakeClock
from tests.fakes.email import FakeEmailSender
from tests.fakes.job_runtime import runtime_over

EMAIL = "reader@example.com"
KEY = get_settings().jwt_secret.get_secret_value()


async def issued(session: AsyncSession, clock: FakeClock, purpose: EmailCodePurpose) -> UUID:
    user = await create_user(session)
    code_id = await EmailCodeService(EmailCodeRepository(session), clock, KEY).issue(
        user.id, EMAIL, purpose
    )
    assert code_id is not None
    return code_id


def delivery(session: AsyncSession, sender: FakeEmailSender, clock: FakeClock) -> EmailCodeDelivery:
    return EmailCodeDelivery(session, EmailCodeRepository(session), sender, clock, KEY)


async def test_the_message_carries_the_code_in_russian_without_links(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender
) -> None:
    code_id = await issued(db_session, clock, EmailCodePurpose.VERIFY_EMAIL)

    await delivery(db_session, outbox, clock).deliver(code_id)

    stored = await db_session.get(EmailCode, code_id)
    assert stored is not None
    (message,) = outbox.to(EMAIL)
    assert derive_code(KEY, stored.salt) in message.body
    assert "подтверждения" in message.subject
    assert "15 минут" in message.body
    assert "http" not in message.body
    assert stored.sent_at is not None


async def test_the_reset_message_has_its_own_text(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender
) -> None:
    code_id = await issued(db_session, clock, EmailCodePurpose.RESET_PASSWORD)

    await delivery(db_session, outbox, clock).deliver(code_id)

    assert "сброса" in outbox.to(EMAIL)[0].subject  # noqa: RUF001


async def test_delivering_twice_sends_one_message(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender
) -> None:
    code_id = await issued(db_session, clock, EmailCodePurpose.VERIFY_EMAIL)

    await delivery(db_session, outbox, clock).deliver(code_id)
    await delivery(db_session, outbox, clock).deliver(code_id)

    assert len(outbox.sent) == 1


async def test_an_expired_code_is_not_sent(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender
) -> None:
    code_id = await issued(db_session, clock, EmailCodePurpose.VERIFY_EMAIL)

    clock.advance(timedelta(minutes=16))
    await delivery(db_session, outbox, clock).deliver(code_id)

    assert outbox.sent == []


async def test_a_replaced_code_is_not_sent(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender
) -> None:
    first = await issued(db_session, clock, EmailCodePurpose.VERIFY_EMAIL)
    stored = await db_session.get(EmailCode, first)
    assert stored is not None
    clock.advance(timedelta(seconds=61))
    await EmailCodeService(EmailCodeRepository(db_session), clock, KEY).issue(
        stored.user_id, EMAIL, EmailCodePurpose.VERIFY_EMAIL
    )

    await delivery(db_session, outbox, clock).deliver(first)

    assert outbox.sent == []


async def test_an_unknown_code_is_ignored(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender
) -> None:
    await delivery(db_session, outbox, clock).deliver(UUID(int=1))

    assert outbox.sent == []


async def test_a_failed_send_is_retried_and_marks_the_code_only_once_sent(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender
) -> None:
    code_id = await issued(db_session, clock, EmailCodePurpose.VERIFY_EMAIL)
    outbox.failures.append(TransientEmailError())

    with pytest.raises(TransientEmailError):
        await delivery(db_session, outbox, clock).deliver(code_id)
    await delivery(db_session, outbox, clock).deliver(code_id)

    assert len(outbox.sent) == 1


async def test_the_job_sends_through_the_runtime_sender(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender
) -> None:
    code_id = await issued(db_session, clock, EmailCodePurpose.VERIFY_EMAIL)

    with installed_runtime(runtime_over(db_session, email=outbox)):
        await send_email_code(str(code_id))
        await send_email_code(str(code_id))

    assert len(outbox.sent) == 1


async def test_the_message_carries_an_idempotency_key_of_the_code(
    db_session: AsyncSession, clock: FakeClock, outbox: FakeEmailSender
) -> None:
    code_id = await issued(db_session, clock, EmailCodePurpose.VERIFY_EMAIL)

    await delivery(db_session, outbox, clock).deliver(code_id)

    assert outbox.to(EMAIL)[0].idempotency_key == str(code_id)
