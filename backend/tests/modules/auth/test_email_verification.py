from datetime import timedelta

import pytest
from app.modules.auth.models import AuthIdentity
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import (
    VALID_PASSWORD,
    bearer,
    register_user,
    sign_in,
    unique_email,
    verify_email,
)
from tests.fakes.clock import FakeClock
from tests.fakes.email import FakeEmailSender

VERIFY_URL = "/api/v1/auth/verify-email"
RESEND_URL = "/api/v1/auth/resend-code"
LOGIN_URL = "/api/v1/auth/login"


def wrong_code(real: str) -> str:
    return "000000" if real != "000000" else "111111"


async def test_registration_sends_one_code_to_the_address(
    client: AsyncClient, outbox: FakeEmailSender
) -> None:
    email = await register_user(client)

    assert len(outbox.to(email)) == 1
    assert len(outbox.last_code(email)) == 6


async def test_the_code_gives_a_working_session_and_confirms_the_address(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    email = await register_user(client)

    tokens = await verify_email(client, email)

    profile = await client.get("/api/v1/users/me", headers=bearer(tokens["access_token"]))
    identity = await db_session.scalar(select(AuthIdentity))
    assert profile.status_code == 200
    assert identity is not None
    assert identity.verified_at is not None
    assert (await sign_in(client, email))["access_token"]


async def test_login_is_closed_until_the_address_is_confirmed(client: AsyncClient) -> None:
    email = await register_user(client)

    response = await client.post(LOGIN_URL, json={"email": email, "password": VALID_PASSWORD})

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "email_not_verified"


async def test_an_unverified_login_sends_a_fresh_code_when_the_pause_has_passed(
    client: AsyncClient, outbox: FakeEmailSender, clock: FakeClock
) -> None:
    email = await register_user(client)
    clock.advance(timedelta(seconds=61))

    await client.post(LOGIN_URL, json={"email": email, "password": VALID_PASSWORD})

    assert len(outbox.to(email)) == 2
    tokens = await client.post(VERIFY_URL, json={"email": email, "code": outbox.last_code(email)})
    assert tokens.status_code == 200


async def test_an_unverified_login_inside_the_pause_does_not_send_again(
    client: AsyncClient, outbox: FakeEmailSender
) -> None:
    email = await register_user(client)

    response = await client.post(LOGIN_URL, json={"email": email, "password": VALID_PASSWORD})

    assert response.status_code == 403
    assert len(outbox.to(email)) == 1


async def test_a_wrong_password_does_not_reveal_or_send_anything(
    client: AsyncClient, outbox: FakeEmailSender, clock: FakeClock
) -> None:
    email = await register_user(client)
    clock.advance(timedelta(seconds=61))

    response = await client.post(LOGIN_URL, json={"email": email, "password": "Wrong-Pass-1"})

    assert response.json()["error"]["code"] == "invalid_credentials"
    assert len(outbox.to(email)) == 1


async def test_a_wrong_code_is_rejected_and_costs_an_attempt(client: AsyncClient) -> None:
    email = await register_user(client)

    response = await client.post(VERIFY_URL, json={"email": email, "code": "000000"})

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_code"


async def test_five_wrong_codes_kill_the_code_even_for_the_right_one(
    client: AsyncClient, outbox: FakeEmailSender
) -> None:
    email = await register_user(client)
    real = outbox.last_code(email)
    for _ in range(5):
        await client.post(VERIFY_URL, json={"email": email, "code": wrong_code(real)})

    response = await client.post(VERIFY_URL, json={"email": email, "code": real})

    assert response.status_code == 400


async def test_an_expired_code_is_rejected(
    client: AsyncClient, outbox: FakeEmailSender, clock: FakeClock
) -> None:
    email = await register_user(client)
    clock.advance(timedelta(minutes=15, seconds=1))

    response = await client.post(VERIFY_URL, json={"email": email, "code": outbox.last_code(email)})

    assert response.status_code == 400


async def test_a_code_works_once(client: AsyncClient, outbox: FakeEmailSender) -> None:
    email = await register_user(client)
    code = outbox.last_code(email)
    await client.post(VERIFY_URL, json={"email": email, "code": code})

    again = await client.post(VERIFY_URL, json={"email": email, "code": code})

    assert again.status_code == 400


async def test_an_unknown_address_gets_the_same_answer_as_a_wrong_code(
    client: AsyncClient,
) -> None:
    known = await register_user(client)

    wrong = await client.post(VERIFY_URL, json={"email": known, "code": "000000"})
    unknown = await client.post(VERIFY_URL, json={"email": unique_email(), "code": "000000"})

    assert wrong.status_code == unknown.status_code == 400
    assert wrong.json() == unknown.json()


@pytest.mark.parametrize(
    "code", ["12345", "1234567", "12345a", "", "\uff11\uff12\uff13\uff14\uff15\uff16"]
)
async def test_a_malformed_code_is_a_validation_error(client: AsyncClient, code: str) -> None:
    response = await client.post(VERIFY_URL, json={"email": unique_email(), "code": code})

    assert response.status_code == 422


async def test_resend_sends_a_new_code_that_confirms_the_address(
    client: AsyncClient, outbox: FakeEmailSender, clock: FakeClock
) -> None:
    email = await register_user(client)
    clock.advance(timedelta(seconds=61))

    response = await client.post(RESEND_URL, json={"email": email})
    confirmed = await client.post(
        VERIFY_URL, json={"email": email, "code": outbox.last_code(email)}
    )

    assert response.status_code == 202
    assert len(outbox.to(email)) == 2
    assert confirmed.status_code == 200


async def test_resend_inside_the_pause_answers_the_same_and_sends_nothing(
    client: AsyncClient, outbox: FakeEmailSender
) -> None:
    email = await register_user(client)

    response = await client.post(RESEND_URL, json={"email": email})

    assert response.status_code == 202
    assert len(outbox.to(email)) == 1


async def test_resend_for_an_unknown_or_verified_address_sends_nothing(
    client: AsyncClient, outbox: FakeEmailSender, clock: FakeClock
) -> None:
    verified = await register_user(client)
    await verify_email(client, verified)
    clock.advance(timedelta(seconds=61))
    count = len(outbox.sent)

    unknown = await client.post(RESEND_URL, json={"email": unique_email()})
    known = await client.post(RESEND_URL, json={"email": verified})

    assert unknown.status_code == known.status_code == 202
    assert len(outbox.sent) == count


async def test_at_most_five_codes_per_hour_reach_the_address(
    client: AsyncClient, outbox: FakeEmailSender, clock: FakeClock
) -> None:
    email = await register_user(client)

    for _ in range(8):
        clock.advance(timedelta(seconds=61))
        await client.post(RESEND_URL, json={"email": email})

    assert len(outbox.to(email)) == 5
