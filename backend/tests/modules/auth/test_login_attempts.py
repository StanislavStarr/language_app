from datetime import timedelta

from app.modules.auth.models import AuthAttempt
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import VALID_PASSWORD, register_verified_user, sign_in
from tests.fakes.clock import FakeClock

LOGIN_URL = "/api/v1/auth/login"
OTHER_CLIENT = ("10.0.0.2", 50000)


async def fail_login(client: AsyncClient, email: str, times: int) -> None:
    for _ in range(times):
        response = await client.post(LOGIN_URL, json={"email": email, "password": "Wrong-Pass-1"})
        assert response.status_code == 401


async def test_the_sixth_attempt_after_five_failures_is_blocked_even_with_the_right_password(
    client: AsyncClient,
) -> None:
    email = await register_verified_user(client)
    await fail_login(client, email, 5)

    response = await client.post(LOGIN_URL, json={"email": email, "password": VALID_PASSWORD})

    assert response.status_code == 429
    assert response.json()["error"]["code"] == "too_many_attempts"
    assert response.headers["Retry-After"] == "900"
    assert response.json()["error"]["details"]["retry_after_seconds"] == 900


async def test_four_failures_do_not_block_the_next_login(client: AsyncClient) -> None:
    email = await register_verified_user(client)
    await fail_login(client, email, 4)

    response = await client.post(LOGIN_URL, json={"email": email, "password": VALID_PASSWORD})

    assert response.status_code == 200


async def test_an_unknown_address_is_limited_the_same_way(client: AsyncClient) -> None:
    await fail_login(client, "nobody@example.com", 5)

    response = await client.post(
        LOGIN_URL, json={"email": "nobody@example.com", "password": VALID_PASSWORD}
    )

    assert response.status_code == 429


async def test_the_block_ends_after_the_window(client: AsyncClient, clock: FakeClock) -> None:
    email = await register_verified_user(client)
    await fail_login(client, email, 5)

    clock.advance(timedelta(minutes=15, seconds=1))
    response = await client.post(LOGIN_URL, json={"email": email, "password": VALID_PASSWORD})

    assert response.status_code == 200


async def test_the_retry_after_counts_down_from_the_first_failure(
    client: AsyncClient, clock: FakeClock
) -> None:
    email = await register_verified_user(client)
    await fail_login(client, email, 5)

    clock.advance(timedelta(minutes=10))
    response = await client.post(LOGIN_URL, json={"email": email, "password": VALID_PASSWORD})

    assert response.status_code == 429
    assert response.headers["Retry-After"] == "300"


async def test_a_successful_login_clears_the_failures(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    email = await register_verified_user(client)
    await fail_login(client, email, 4)

    await sign_in(client, email)
    await fail_login(client, email, 4)

    assert await db_session.scalar(select(func.count()).select_from(AuthAttempt)) == 4


async def test_failures_from_another_address_do_not_block_this_one(client: AsyncClient) -> None:
    email = await register_verified_user(client)
    other = await register_verified_user(client)
    await fail_login(client, other, 5)

    response = await client.post(LOGIN_URL, json={"email": email, "password": VALID_PASSWORD})

    assert response.status_code == 200


async def test_failures_from_another_ip_do_not_block_this_one(
    client: AsyncClient, app: FastAPI
) -> None:
    email = await register_verified_user(client)
    await fail_login(client, email, 5)

    transport = ASGITransport(app=app, raise_app_exceptions=False, client=OTHER_CLIENT)
    async with AsyncClient(transport=transport, base_url="http://test") as other_client:
        response = await other_client.post(
            LOGIN_URL, json={"email": email, "password": VALID_PASSWORD}
        )

    assert response.status_code == 200


async def test_attempts_are_stored_without_the_address_or_the_ip(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await fail_login(client, "reader@example.com", 1)

    stored = await db_session.scalar(select(AuthAttempt.key_hash))

    assert stored is not None
    assert "reader" not in stored
    assert "127.0.0.1" not in stored


async def test_old_failures_are_deleted_when_a_new_one_is_recorded(
    client: AsyncClient, db_session: AsyncSession, clock: FakeClock
) -> None:
    await fail_login(client, "reader@example.com", 3)

    clock.advance(timedelta(minutes=16))
    await fail_login(client, "reader@example.com", 1)

    assert await db_session.scalar(select(func.count()).select_from(AuthAttempt)) == 1


async def test_every_attempt_takes_the_advisory_lock_of_its_key(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await fail_login(client, "reader@example.com", 1)

    held = await db_session.scalar(
        text(
            "SELECT count(*) FROM pg_locks "
            "WHERE locktype = 'advisory' AND pid = pg_backend_pid() AND granted"
        )
    )

    assert held == 1
