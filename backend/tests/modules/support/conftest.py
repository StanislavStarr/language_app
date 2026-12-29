from collections.abc import Callable
from typing import Any

import pytest
from app.modules.support.config import SupportConfig
from app.modules.support.constants import WEBHOOK_SECRET_HEADER
from app.modules.support.dependencies import get_support_config, get_telegram_api
from fastapi import FastAPI
from httpx import AsyncClient, Response
from tests.fakes.telegram import FakeTelegramApi

GROUP_ID = -1001234567890
OWNER_ID = 77
WEBHOOK_SECRET = "webhook-secret-value"  # noqa: S105
URL = "/api/v1/support/telegram/webhook"

type Update = dict[str, Any]
type PostUpdate = Callable[[Update], Any]


@pytest.fixture
def telegram() -> FakeTelegramApi:
    return FakeTelegramApi()


@pytest.fixture(autouse=True)
def configured_support(app: FastAPI, telegram: FakeTelegramApi) -> None:
    config = SupportConfig(group_id=GROUP_ID, owner_id=OWNER_ID, webhook_secret=WEBHOOK_SECRET)
    app.dependency_overrides[get_support_config] = lambda: config
    app.dependency_overrides[get_telegram_api] = lambda: telegram


async def deliver(client: AsyncClient, update: Update, secret: str = WEBHOOK_SECRET) -> Response:
    return await client.post(URL, json=update, headers={WEBHOOK_SECRET_HEADER: secret})


def user_update(
    update_id: int, user_id: int, text: str | None = "Вопрос", **content: Any
) -> Update:
    message: Update = {
        "message_id": update_id,
        "chat": {"id": user_id, "type": "private"},
        "from": {"id": user_id, "is_bot": False},
        **content,
    }
    if text is not None:
        message["text"] = text
    return {"update_id": update_id, "message": message}


def group_update(
    update_id: int,
    topic_id: int | None,
    text: str | None = "Ответ",
    sender_id: int = OWNER_ID,
    **content: Any,
) -> Update:
    message: Update = {
        "message_id": update_id,
        "chat": {"id": GROUP_ID, "type": "supergroup"},
        "from": {"id": sender_id, "is_bot": False},
        **content,
    }
    if topic_id is not None:
        message["message_thread_id"] = topic_id
        message["is_topic_message"] = True
    if text is not None:
        message["text"] = text
    return {"update_id": update_id, "message": message}
