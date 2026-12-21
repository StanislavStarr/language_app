import pytest
from app.core.security import spend_password_verification_time
from app.modules.auth.models import AuthSession
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import VALID_PASSWORD, bearer, register_verified_user, sign_in, unique_email

LOGIN_URL = "/api/v1/auth/login"


async def test_login_returns_a_working_token_pair(client: AsyncClient) -> None:
    email = await register_verified_user(client)

    tokens = await sign_in(client, email)

    profile = await client.get("/api/v1/users/me", headers=bearer(tokens["access_token"]))
    assert profile.status_code == 200
    assert tokens["refresh_token"]


async def test_login_ignores_case_and_surrounding_spaces_in_the_address(
    client: AsyncClient,
) -> None:
    await register_verified_user(client, "Reader@Example.com")

    response = await client.post(
        LOGIN_URL, json={"email": " READER@example.COM ", "password": VALID_PASSWORD}
    )

    assert response.status_code == 200


async def test_the_same_account_signs_in_on_two_devices_with_separate_sessions(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    email = await register_verified_user(client)

    first = await sign_in(client, email)
    second = await sign_in(client, email)

    assert first["refresh_token"] != second["refresh_token"]
    assert await db_session.scalar(select(func.count()).select_from(AuthSession)) == 3


async def test_a_wrong_password_and_an_unknown_address_answer_identically(
    client: AsyncClient,
) -> None:
    email = await register_verified_user(client)

    wrong_password = await client.post(LOGIN_URL, json={"email": email, "password": "Wrong-Pass-1"})
    unknown_address = await client.post(
        LOGIN_URL, json={"email": unique_email(), "password": VALID_PASSWORD}
    )

    assert wrong_password.status_code == unknown_address.status_code == 401
    assert wrong_password.json() == unknown_address.json()
    assert wrong_password.json()["error"]["code"] == "invalid_credentials"


async def test_login_accepts_any_password_text_up_to_the_input_limit(client: AsyncClient) -> None:
    email = await register_verified_user(client)

    response = await client.post(LOGIN_URL, json={"email": email, "password": "é" * 500})

    assert response.status_code == 401


async def test_login_rejects_an_oversized_password(client: AsyncClient) -> None:
    response = await client.post(LOGIN_URL, json={"email": unique_email(), "password": "a" * 5000})

    assert response.status_code == 422


async def test_an_unknown_address_still_spends_a_password_verification(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    spent: list[str] = []

    async def spy(password: str) -> None:
        spent.append(password)
        await spend_password_verification_time(password)

    monkeypatch.setattr("app.modules.auth.service.spend_password_verification_time", spy)

    await client.post(LOGIN_URL, json={"email": unique_email(), "password": VALID_PASSWORD})

    assert spent == [VALID_PASSWORD]
