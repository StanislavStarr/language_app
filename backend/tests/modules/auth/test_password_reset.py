from datetime import timedelta

from httpx import AsyncClient
from tests.factories import (
    VALID_PASSWORD,
    register_user,
    register_verified_user,
    sign_in,
    unique_email,
    verify_email,
)
from tests.fakes.clock import FakeClock
from tests.fakes.email import FakeEmailSender

REQUEST_URL = "/api/v1/auth/password-reset/request"
CONFIRM_URL = "/api/v1/auth/password-reset/confirm"
LOGIN_URL = "/api/v1/auth/login"
REFRESH_URL = "/api/v1/auth/refresh"
NEW_PASSWORD = "Brand-New-Pass-9"  # noqa: S105


async def ask_for_reset(client: AsyncClient, email: str, outbox: FakeEmailSender) -> str:
    response = await client.post(REQUEST_URL, json={"email": email})
    assert response.status_code == 202
    return outbox.last_code(email)


async def test_a_known_and_an_unknown_address_get_the_same_answer(
    client: AsyncClient, outbox: FakeEmailSender
) -> None:
    known = await register_verified_user(client)

    for_known = await client.post(REQUEST_URL, json={"email": known})
    for_unknown = await client.post(REQUEST_URL, json={"email": unique_email()})

    assert for_known.status_code == for_unknown.status_code == 202
    assert for_known.content == for_unknown.content
    assert len(outbox.to(known)) == 2


async def test_the_code_sets_a_new_password(client: AsyncClient, outbox: FakeEmailSender) -> None:
    email = await register_verified_user(client)
    code = await ask_for_reset(client, email, outbox)

    response = await client.post(
        CONFIRM_URL, json={"email": email, "code": code, "new_password": NEW_PASSWORD}
    )

    assert response.status_code == 204
    old = await client.post(LOGIN_URL, json={"email": email, "password": VALID_PASSWORD})
    assert old.status_code == 401
    assert (await sign_in(client, email, NEW_PASSWORD))["access_token"]


async def test_the_reset_revokes_every_session(
    client: AsyncClient, outbox: FakeEmailSender
) -> None:
    email = await register_verified_user(client)
    phone = await sign_in(client, email)
    tablet = await sign_in(client, email)
    code = await ask_for_reset(client, email, outbox)

    await client.post(
        CONFIRM_URL, json={"email": email, "code": code, "new_password": NEW_PASSWORD}
    )

    for tokens in (phone, tablet):
        response = await client.post(REFRESH_URL, json={"refresh_token": tokens["refresh_token"]})
        assert response.status_code == 401


async def test_a_reset_code_works_once(client: AsyncClient, outbox: FakeEmailSender) -> None:
    email = await register_verified_user(client)
    code = await ask_for_reset(client, email, outbox)
    body = {"email": email, "code": code, "new_password": NEW_PASSWORD}
    await client.post(CONFIRM_URL, json=body)

    again = await client.post(CONFIRM_URL, json=body)

    assert again.status_code == 400
    assert again.json()["error"]["code"] == "invalid_code"


async def test_a_wrong_or_expired_code_changes_nothing(
    client: AsyncClient, outbox: FakeEmailSender, clock: FakeClock
) -> None:
    email = await register_verified_user(client)
    code = await ask_for_reset(client, email, outbox)
    wrong = await client.post(
        CONFIRM_URL, json={"email": email, "code": "000000", "new_password": NEW_PASSWORD}
    )
    clock.advance(timedelta(minutes=16))
    expired = await client.post(
        CONFIRM_URL, json={"email": email, "code": code, "new_password": NEW_PASSWORD}
    )

    assert wrong.status_code == expired.status_code == 400
    assert (await sign_in(client, email))["access_token"]


async def test_a_weak_new_password_is_rejected_without_spending_the_code(
    client: AsyncClient, outbox: FakeEmailSender
) -> None:
    email = await register_verified_user(client)
    code = await ask_for_reset(client, email, outbox)

    weak = await client.post(
        CONFIRM_URL, json={"email": email, "code": code, "new_password": "weak"}
    )
    strong = await client.post(
        CONFIRM_URL, json={"email": email, "code": code, "new_password": NEW_PASSWORD}
    )

    assert weak.status_code == 422
    assert weak.json()["error"]["code"] == "weak_password"
    assert strong.status_code == 204


async def test_an_unknown_address_cannot_confirm(client: AsyncClient) -> None:
    response = await client.post(
        CONFIRM_URL,
        json={"email": unique_email(), "code": "123456", "new_password": NEW_PASSWORD},
    )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_code"


async def test_a_reset_also_confirms_an_address_that_was_never_verified(
    client: AsyncClient, outbox: FakeEmailSender
) -> None:
    email = await register_user(client)
    code = await ask_for_reset(client, email, outbox)

    await client.post(
        CONFIRM_URL, json={"email": email, "code": code, "new_password": NEW_PASSWORD}
    )

    assert (await sign_in(client, email, NEW_PASSWORD))["access_token"]


async def test_a_verification_code_cannot_reset_a_password(
    client: AsyncClient, outbox: FakeEmailSender
) -> None:
    email = await register_user(client)
    verification_code = outbox.last_code(email)
    await verify_email(client, email)

    response = await client.post(
        CONFIRM_URL,
        json={"email": email, "code": verification_code, "new_password": NEW_PASSWORD},
    )

    assert response.status_code == 400
