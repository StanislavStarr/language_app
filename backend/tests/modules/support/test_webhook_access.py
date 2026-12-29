from app.modules.support.constants import WEBHOOK_SECRET_HEADER
from app.modules.support.dependencies import get_support_config
from fastapi import FastAPI
from httpx import AsyncClient
from tests.fakes.telegram import FakeTelegramApi
from tests.modules.support.conftest import URL, deliver, user_update


async def test_a_wrong_secret_is_rejected_before_any_processing(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    response = await deliver(client, user_update(1, 5012), secret="not-the-secret-at-all")  # noqa: S106

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "invalid_webhook_secret"
    assert telegram.calls == []


async def test_a_non_ascii_secret_is_rejected_without_an_error(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    response = await client.post(
        URL,
        json=user_update(1, 5012),
        headers=[
            (WEBHOOK_SECRET_HEADER.lower().encode(), "секрет".encode("latin-1", "ignore") + b"\xe9")
        ],
    )

    assert response.status_code == 403
    assert telegram.calls == []


async def test_a_missing_secret_is_rejected(client: AsyncClient, telegram: FakeTelegramApi) -> None:
    response = await client.post(URL, json=user_update(1, 5012))

    assert response.status_code == 403
    assert telegram.calls == []


async def test_the_endpoint_is_off_until_the_bot_is_configured(
    app: FastAPI, client: AsyncClient
) -> None:
    app.dependency_overrides[get_support_config] = lambda: None

    response = await deliver(client, user_update(1, 5012))

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "support_disabled"


async def test_updates_without_a_message_are_acknowledged(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    response = await deliver(client, {"update_id": 1, "edited_message": {"message_id": 1}})

    assert response.status_code == 204
    assert telegram.calls == []
