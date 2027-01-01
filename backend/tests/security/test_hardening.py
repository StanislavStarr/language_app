from collections.abc import AsyncIterator

import pytest
from app.core.config import Settings
from app.core.database import get_session
from app.main import app, create_app
from fastapi import FastAPI
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute
from httpx import ASGITransport, AsyncClient
from pydantic import SecretStr
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.pool import NullPool

from tests.factories import VALID_PASSWORD, bearer, register_user, unique_email, verify_email
from tests.test_health import UNREACHABLE_DATABASE_URL

PRODUCTION = Settings(
    app_env="production",
    jwt_secret=SecretStr("p" * 40),
    log_emails_instead_of_sending=True,
)


@pytest.fixture
async def production_client() -> AsyncIterator[AsyncClient]:
    transport = ASGITransport(app=create_app(PRODUCTION), raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json"])
async def test_api_documentation_is_not_served_in_production(
    production_client: AsyncClient, path: str
) -> None:
    assert (await production_client.get(path)).status_code == 404


async def test_api_documentation_stays_available_locally(client: AsyncClient) -> None:
    assert (await client.get("/openapi.json")).status_code == 200


async def test_responses_forbid_content_type_sniffing(client: AsyncClient) -> None:
    response = await client.get("/health")

    assert response.headers["x-content-type-options"] == "nosniff"


async def test_api_responses_are_not_cached(client: AsyncClient) -> None:
    api = await client.get("/api/v1/users/me")
    health = await client.get("/health")

    assert api.headers["cache-control"] == "no-store"
    assert "cache-control" not in health.headers


async def test_production_tells_browsers_to_stay_on_https(
    client: AsyncClient, production_client: AsyncClient
) -> None:
    secure = await production_client.get("/health")
    local = await client.get("/health")

    assert secure.headers["strict-transport-security"].startswith("max-age=")
    assert "strict-transport-security" not in local.headers


async def test_error_responses_do_not_expose_internals(client: AsyncClient) -> None:
    response = await client.post(
        "/api/v1/auth/login", content=b"{bad", headers={"content-type": "application/json"}
    )

    assert response.status_code == 422
    assert set(response.json()["error"]) == {"code", "message", "details"}
    assert "Traceback" not in response.text
    assert 'File "' not in response.text


async def test_cross_origin_requests_get_no_cors_permission(client: AsyncClient) -> None:
    response = await client.get("/health", headers={"Origin": "https://evil.example"})

    preflight = await client.options(
        "/api/v1/users/me",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
    )

    assert "access-control-allow-origin" not in response.headers
    assert "access-control-allow-origin" not in preflight.headers


async def test_logs_never_contain_passwords_tokens_addresses_or_book_text(
    client: AsyncClient, capsys: pytest.CaptureFixture[str]
) -> None:
    address = unique_email()
    await register_user(client, address)
    wrong = await client.post(
        "/api/v1/auth/login", json={"email": address, "password": "Wrong-Pass-9"}
    )
    tokens = await verify_email(client, address)
    await client.get("/api/v1/users/me", headers=bearer(tokens["access_token"]))
    upload = await client.post(
        "/api/v1/books",
        files={"file": ("secret-title.txt", b"Chapter 1\n\nA private sentence.", "text/plain")},
        headers=bearer(tokens["access_token"]),
    )

    logged = capsys.readouterr().out

    assert wrong.status_code == 401
    assert upload.status_code == 201
    assert "request_completed" in logged
    for secret in (
        address,
        VALID_PASSWORD,
        "Wrong-Pass-9",
        tokens["access_token"],
        tokens["refresh_token"],
        "A private sentence",
        "secret-title",
    ):
        assert secret not in logged


def test_every_protected_route_is_rate_limited() -> None:
    def names(dependant: Dependant) -> set[str]:
        found = {getattr(dependant.call, "__name__", "")}
        for child in dependant.dependencies:
            found |= names(child)
        return found

    unlimited = [
        route.path
        for route in app.routes
        if isinstance(route, APIRoute)
        and route.path.startswith("/api")
        and "get_current_user" in names(route.dependant)
        and "get_rate_limited_user" not in names(route.dependant)
    ]

    assert unlimited == []


@pytest.mark.parametrize("path", ["/metrics", "/", "/admin", "/.env", "/api/v1"])
async def test_unlisted_routes_answer_with_the_plain_error_format(
    client: AsyncClient, path: str
) -> None:
    response = await client.get(path)

    assert response.status_code == 404
    assert set(response.json()["error"]) == {"code", "message", "details"}


async def test_unready_answer_does_not_describe_the_database(
    app: FastAPI, client: AsyncClient
) -> None:
    engine = create_async_engine(UNREACHABLE_DATABASE_URL, poolclass=NullPool)

    async def unreachable_session() -> AsyncIterator[AsyncSession]:
        async with AsyncSession(engine) as session:
            yield session

    app.dependency_overrides[get_session] = unreachable_session

    response = await client.get("/ready")
    await engine.dispose()

    assert response.status_code == 503
    assert response.json()["error"] == {
        "code": "database_unavailable",
        "message": "Database is unavailable",
        "details": None,
    }
