import pytest
from httpx import AsyncClient

from tests.factories import VALID_PASSWORD, unique_email

ATTEMPTS = 40


@pytest.mark.xfail(strict=True, reason="F10: registration is not limited per client, fix in T12.6")
async def test_one_client_cannot_register_an_unlimited_number_of_addresses(
    client: AsyncClient,
) -> None:
    statuses = [
        (
            await client.post(
                "/api/v1/auth/register",
                json={"email": unique_email(), "password": VALID_PASSWORD},
            )
        ).status_code
        for _ in range(ATTEMPTS)
    ]

    assert 429 in statuses


@pytest.mark.xfail(
    strict=True, reason="F10: password reset mail is not limited per client, fix in T12.6"
)
async def test_one_client_cannot_trigger_mail_to_an_unlimited_number_of_addresses(
    client: AsyncClient,
) -> None:
    statuses = [
        (
            await client.post("/api/v1/auth/password-reset/request", json={"email": unique_email()})
        ).status_code
        for _ in range(ATTEMPTS)
    ]

    assert 429 in statuses
