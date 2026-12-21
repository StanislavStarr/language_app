from datetime import timedelta
from uuid import uuid4

import jwt
from app.core.config import get_settings
from app.core.security import issue_access_token
from httpx import AsyncClient
from tests.factories import bearer, register_verified_user, sign_in


async def test_request_without_token_is_unauthorized(client: AsyncClient) -> None:
    response = await client.get("/api/v1/users/me")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "token_missing"


async def test_request_with_malformed_token_is_unauthorized(client: AsyncClient) -> None:
    response = await client.get("/api/v1/users/me", headers=bearer("garbage"))

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "token_invalid"


async def test_request_with_expired_token_is_unauthorized(client: AsyncClient) -> None:
    token = issue_access_token(
        uuid4(), get_settings().jwt_secret.get_secret_value(), timedelta(seconds=-1)
    )

    response = await client.get("/api/v1/users/me", headers=bearer(token))

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "token_expired"


async def test_token_of_unknown_user_is_unauthorized(client: AsyncClient) -> None:
    token = issue_access_token(
        uuid4(), get_settings().jwt_secret.get_secret_value(), timedelta(days=1)
    )

    response = await client.get("/api/v1/users/me", headers=bearer(token))

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "token_invalid"


async def test_the_access_token_lives_thirty_minutes(client: AsyncClient) -> None:
    tokens = await sign_in(client, await register_verified_user(client))

    claims = jwt.decode(tokens["access_token"], options={"verify_signature": False})
    assert claims["exp"] - claims["iat"] == 30 * 60
