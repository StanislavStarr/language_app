import pytest
from app.modules.auth.enums import AuthProvider
from app.modules.auth.models import AuthIdentity
from app.modules.users.models import User
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import VALID_PASSWORD, bearer, register_user, unique_email, verify_email

REGISTER_URL = "/api/v1/auth/register"


async def test_registration_creates_a_ru_en_a1_user(client: AsyncClient) -> None:
    email = await register_user(client)

    token = (await verify_email(client, email))["access_token"]
    profile = (await client.get("/api/v1/users/me", headers=bearer(token))).json()
    languages = {
        item["code"]: item["id"] for item in (await client.get("/api/v1/languages")).json()
    }
    assert profile["native_language_id"] == languages["ru"]
    assert profile["learning_language_id"] == languages["en"]
    assert profile["cefr_level"] == "A1"
    assert profile["answer_language"] == "en_simple"
    assert profile["onboarding_completed_at"] is None


async def test_registration_returns_the_normalized_address_without_tokens(
    client: AsyncClient,
) -> None:
    response = await client.post(
        REGISTER_URL, json={"email": "  Reader@Example.COM ", "password": VALID_PASSWORD}
    )

    assert response.status_code == 201
    assert response.json() == {"email": "reader@example.com"}


async def test_the_password_is_stored_as_an_argon2id_hash(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await register_user(client)

    identity = await db_session.scalar(select(AuthIdentity))
    assert identity is not None
    assert identity.provider == AuthProvider.EMAIL
    assert identity.secret_hash is not None
    assert identity.secret_hash.startswith("$argon2id$")
    assert VALID_PASSWORD not in identity.secret_hash


async def test_a_taken_address_is_a_conflict_regardless_of_case(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    email = await register_user(client, "Reader@Example.com")

    response = await client.post(
        REGISTER_URL, json={"email": email.upper(), "password": VALID_PASSWORD}
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "email_taken"
    assert await db_session.scalar(select(func.count()).select_from(User)) == 1


@pytest.mark.parametrize("password", ["short1A-", "Valid-Pass-1"])
async def test_a_password_that_meets_the_rules_is_accepted(
    client: AsyncClient, password: str
) -> None:
    response = await client.post(REGISTER_URL, json={"email": unique_email(), "password": password})

    assert response.status_code == 201


@pytest.mark.parametrize(
    ("password", "unmet"),
    [
        ("valid-pass-1", ["uppercase"]),
        ("VALID-PASS-1", ["lowercase"]),
        ("ValidPass12", ["special"]),
        ("Valid-Pass", ["digit"]),
        ("Valid Pass-1", ["allowed_characters"]),
        ("abc", ["min_length", "uppercase", "digit", "special"]),
    ],
)
async def test_a_weak_password_lists_the_unmet_requirements(
    client: AsyncClient, db_session: AsyncSession, password: str, unmet: list[str]
) -> None:
    response = await client.post(REGISTER_URL, json={"email": unique_email(), "password": password})

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "weak_password"
    assert response.json()["error"]["details"]["unmet"] == unmet
    assert await db_session.scalar(select(func.count()).select_from(User)) == 0


async def test_a_password_equal_to_the_address_is_weak(client: AsyncClient) -> None:
    response = await client.post(
        REGISTER_URL, json={"email": "Aa-aaaaa@example.com", "password": "aa-aaaaa@example.com"}
    )

    assert response.status_code == 422
    assert "different_from_email" in response.json()["error"]["details"]["unmet"]


@pytest.mark.parametrize("email", ["", "not-an-address", "a@b", "x" * 250 + "@example.com"])
async def test_an_invalid_address_is_a_validation_error(client: AsyncClient, email: str) -> None:
    response = await client.post(REGISTER_URL, json={"email": email, "password": VALID_PASSWORD})

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


async def test_unknown_fields_are_rejected(client: AsyncClient) -> None:
    response = await client.post(
        REGISTER_URL,
        json={"email": unique_email(), "password": VALID_PASSWORD, "role": "admin"},
    )

    assert response.status_code == 422
