import pytest
from app.core.rate_limit import MultiWindowRateLimiter, RateLimitedError
from app.modules.auth.rate_limits import build_mail_rate_limiter
from fastapi import FastAPI
from httpx import AsyncClient

from tests.factories import VALID_PASSWORD, unique_email
from tests.fakes.email import FakeEmailSender

REGISTER_URL = "/api/v1/auth/register"
RESET_URL = "/api/v1/auth/password-reset/request"
RESEND_URL = "/api/v1/auth/resend-code"
PER_MINUTE = 3


@pytest.fixture(autouse=True)
def real_mail_limits(app: FastAPI) -> None:
    app.state.mail_rate_limiter = build_mail_rate_limiter()


async def register(client: AsyncClient) -> int:
    response = await client.post(
        REGISTER_URL, json={"email": unique_email(), "password": VALID_PASSWORD}
    )
    return response.status_code


async def request_reset(client: AsyncClient) -> int:
    return (await client.post(RESET_URL, json={"email": unique_email()})).status_code


async def resend(client: AsyncClient) -> int:
    return (await client.post(RESEND_URL, json={"email": unique_email()})).status_code


async def test_the_fourth_registration_within_a_minute_is_refused(client: AsyncClient) -> None:
    statuses = [await register(client) for _ in range(PER_MINUTE + 1)]

    assert statuses == [201, 201, 201, 429]


async def test_password_reset_requests_are_limited_per_client(client: AsyncClient) -> None:
    statuses = [await request_reset(client) for _ in range(PER_MINUTE + 1)]

    assert statuses == [202, 202, 202, 429]


async def test_resend_requests_are_limited_per_client(client: AsyncClient) -> None:
    statuses = [await resend(client) for _ in range(PER_MINUTE + 1)]

    assert statuses == [202, 202, 202, 429]


async def test_the_limit_is_shared_by_the_three_mail_endpoints(client: AsyncClient) -> None:
    await register(client)
    await request_reset(client)
    await resend(client)

    assert await register(client) == 429


async def test_a_refused_request_tells_when_to_retry_and_sends_nothing(
    client: AsyncClient, outbox: FakeEmailSender
) -> None:
    for _ in range(PER_MINUTE):
        await register(client)
    sent = len(outbox.sent)

    response = await client.post(
        REGISTER_URL, json={"email": unique_email(), "password": VALID_PASSWORD}
    )

    assert response.status_code == 429
    assert response.json()["error"]["code"] == "rate_limited"
    assert int(response.headers["retry-after"]) > 0
    assert len(outbox.sent) == sent


class Stopwatch:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


def acquired(limiter: MultiWindowRateLimiter, stopwatch: Stopwatch, at: float) -> bool:
    stopwatch.now = at
    try:
        limiter.acquire("client")
    except RateLimitedError:
        return False
    return True


def test_each_window_refuses_on_its_own_and_frees_up_with_time() -> None:
    stopwatch = Stopwatch()
    limiter = build_mail_rate_limiter(stopwatch)

    first_minute = [acquired(limiter, stopwatch, at) for at in (0.0, 1.0, 2.0, 3.0)]
    second_minute = [acquired(limiter, stopwatch, at) for at in (61.0, 62.0, 63.0)]
    after_five_minutes = acquired(limiter, stopwatch, 304.0)

    assert first_minute == [True, True, True, False]
    assert second_minute == [True, True, False]
    assert after_five_minutes is True
