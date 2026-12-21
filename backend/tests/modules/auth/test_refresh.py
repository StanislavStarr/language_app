from datetime import timedelta

from app.modules.auth.models import AuthSession
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, register_verified_user, sign_in
from tests.fakes.clock import FakeClock

REFRESH_URL = "/api/v1/auth/refresh"


async def refresh(client: AsyncClient, token: str) -> dict[str, str]:
    response = await client.post(REFRESH_URL, json={"refresh_token": token})
    assert response.status_code == 200
    tokens: dict[str, str] = response.json()
    return tokens


async def signed_in(client: AsyncClient) -> dict[str, str]:
    return await sign_in(client, await register_verified_user(client))


async def test_refresh_returns_a_new_working_pair(client: AsyncClient) -> None:
    first = await signed_in(client)

    second = await refresh(client, first["refresh_token"])

    assert second["refresh_token"] != first["refresh_token"]
    profile = await client.get("/api/v1/users/me", headers=bearer(second["access_token"]))
    assert profile.status_code == 200


async def test_the_rotated_token_is_rejected_after_the_grace_period_and_kills_the_chain(
    client: AsyncClient, clock: FakeClock
) -> None:
    first = await signed_in(client)
    second = await refresh(client, first["refresh_token"])

    clock.advance(timedelta(seconds=31))
    replay = await client.post(REFRESH_URL, json={"refresh_token": first["refresh_token"]})
    successor = await client.post(REFRESH_URL, json={"refresh_token": second["refresh_token"]})

    assert replay.status_code == 401
    assert replay.json()["error"]["code"] == "invalid_refresh_token"
    assert successor.status_code == 401


async def test_a_replay_within_the_grace_period_returns_a_valid_pair(
    client: AsyncClient, clock: FakeClock
) -> None:
    first = await signed_in(client)
    await refresh(client, first["refresh_token"])

    clock.advance(timedelta(seconds=30))
    retried = await refresh(client, first["refresh_token"])

    profile = await client.get("/api/v1/users/me", headers=bearer(retried["access_token"]))
    assert profile.status_code == 200
    again = await refresh(client, retried["refresh_token"])
    assert again["refresh_token"]


async def test_a_replay_within_the_grace_period_does_not_extend_it(
    client: AsyncClient, clock: FakeClock
) -> None:
    first = await signed_in(client)
    await refresh(client, first["refresh_token"])
    clock.advance(timedelta(seconds=20))
    await refresh(client, first["refresh_token"])

    clock.advance(timedelta(seconds=11))
    late = await client.post(REFRESH_URL, json={"refresh_token": first["refresh_token"]})

    assert late.status_code == 401


async def test_an_unknown_token_is_rejected(client: AsyncClient) -> None:
    response = await client.post(REFRESH_URL, json={"refresh_token": "unknown"})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "invalid_refresh_token"


async def test_the_session_expires_after_ninety_days_without_use(
    client: AsyncClient, clock: FakeClock
) -> None:
    first = await signed_in(client)

    clock.advance(timedelta(days=90, seconds=1))
    response = await client.post(REFRESH_URL, json={"refresh_token": first["refresh_token"]})

    assert response.status_code == 401


async def test_every_use_moves_the_expiry_window(client: AsyncClient, clock: FakeClock) -> None:
    tokens = await signed_in(client)

    for _ in range(3):
        clock.advance(timedelta(days=60))
        tokens = await refresh(client, tokens["refresh_token"])

    assert tokens["refresh_token"]


async def test_the_token_is_stored_only_as_a_hash(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    tokens = await signed_in(client)

    stored = (await db_session.scalars(select(AuthSession.token_hash))).all()

    assert tokens["refresh_token"] not in stored
    assert all(len(value) == 64 for value in stored)


async def test_another_users_chain_is_untouched_by_a_theft_response(
    client: AsyncClient, clock: FakeClock
) -> None:
    mine = await signed_in(client)
    theirs = await signed_in(client)
    await refresh(client, mine["refresh_token"])

    clock.advance(timedelta(seconds=31))
    await client.post(REFRESH_URL, json={"refresh_token": mine["refresh_token"]})
    still_working = await client.post(REFRESH_URL, json={"refresh_token": theirs["refresh_token"]})

    assert still_working.status_code == 200


async def test_expired_sessions_of_the_user_are_removed_at_the_next_login(
    client: AsyncClient, db_session: AsyncSession, clock: FakeClock
) -> None:
    email = await register_verified_user(client)
    await sign_in(client, email)

    clock.advance(timedelta(days=91))
    await sign_in(client, email)

    assert await db_session.scalar(select(func.count()).select_from(AuthSession)) == 1


async def test_a_late_replay_kills_a_chain_with_several_live_successors(
    client: AsyncClient, clock: FakeClock
) -> None:
    first = await signed_in(client)
    second = await refresh(client, first["refresh_token"])
    retried = await refresh(client, first["refresh_token"])
    third = await refresh(client, second["refresh_token"])

    clock.advance(timedelta(seconds=31))
    await client.post(REFRESH_URL, json={"refresh_token": first["refresh_token"]})

    for token in (retried, third):
        response = await client.post(REFRESH_URL, json={"refresh_token": token["refresh_token"]})
        assert response.status_code == 401


async def test_an_expired_token_does_not_revoke_its_chain(
    client: AsyncClient, db_session: AsyncSession, clock: FakeClock
) -> None:
    first = await signed_in(client)

    clock.advance(timedelta(days=91))
    await client.post(REFRESH_URL, json={"refresh_token": first["refresh_token"]})

    revoked = await db_session.scalar(
        select(func.count()).select_from(AuthSession).where(AuthSession.revoked_at.is_not(None))
    )
    assert revoked == 0


async def test_refresh_removes_the_expired_sessions_of_the_user(
    client: AsyncClient, db_session: AsyncSession, clock: FakeClock
) -> None:
    email = await register_verified_user(client)
    await sign_in(client, email)
    clock.advance(timedelta(days=60))
    recent = await sign_in(client, email)

    clock.advance(timedelta(days=40))
    await refresh(client, recent["refresh_token"])

    assert await db_session.scalar(select(func.count()).select_from(AuthSession)) == 2
