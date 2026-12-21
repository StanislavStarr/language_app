from httpx import AsyncClient
from tests.factories import register_verified_user, sign_in

LOGOUT_URL = "/api/v1/auth/logout"
REFRESH_URL = "/api/v1/auth/refresh"


async def test_logout_revokes_the_session_chain(client: AsyncClient) -> None:
    tokens = await sign_in(client, await register_verified_user(client))
    rotated = (
        await client.post(REFRESH_URL, json={"refresh_token": tokens["refresh_token"]})
    ).json()

    response = await client.post(LOGOUT_URL, json={"refresh_token": rotated["refresh_token"]})
    refresh = await client.post(REFRESH_URL, json={"refresh_token": rotated["refresh_token"]})
    replay = await client.post(REFRESH_URL, json={"refresh_token": tokens["refresh_token"]})

    assert response.status_code == 204
    assert refresh.status_code == 401
    assert replay.status_code == 401


async def test_logout_leaves_the_other_sessions_of_the_user(client: AsyncClient) -> None:
    email = await register_verified_user(client)
    phone = await sign_in(client, email)
    tablet = await sign_in(client, email)

    await client.post(LOGOUT_URL, json={"refresh_token": phone["refresh_token"]})
    response = await client.post(REFRESH_URL, json={"refresh_token": tablet["refresh_token"]})

    assert response.status_code == 200


async def test_a_logged_out_token_cannot_be_replayed_inside_the_grace_period(
    client: AsyncClient,
) -> None:
    tokens = await sign_in(client, await register_verified_user(client))
    await client.post(REFRESH_URL, json={"refresh_token": tokens["refresh_token"]})

    await client.post(LOGOUT_URL, json={"refresh_token": tokens["refresh_token"]})
    response = await client.post(REFRESH_URL, json={"refresh_token": tokens["refresh_token"]})

    assert response.status_code == 401


async def test_logout_with_an_unknown_token_is_idempotent(client: AsyncClient) -> None:
    response = await client.post(LOGOUT_URL, json={"refresh_token": "unknown"})

    assert response.status_code == 204
