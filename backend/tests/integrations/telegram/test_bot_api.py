import json
from collections.abc import AsyncIterator

import httpx
import pytest
import respx
from app.core.config import Settings
from app.integrations.telegram.bot_api import API_ROOT, TelegramBotApi
from app.integrations.telegram.factory import build_telegram_api
from app.integrations.telegram.provider import TelegramRejectedError, TelegramTransientError
from structlog.testing import capture_logs

TOKEN = "123456:secret-token"  # noqa: S105
ROOT = f"{API_ROOT}/bot{TOKEN}"


@pytest.fixture
async def api() -> AsyncIterator[TelegramBotApi]:
    async with httpx.AsyncClient() as http_client:
        yield TelegramBotApi(http_client, TOKEN)


@respx.mock
async def test_send_message_posts_the_text_to_the_chat_and_topic(api: TelegramBotApi) -> None:
    route = respx.post(f"{ROOT}/sendMessage").respond(200, json={"ok": True, "result": {}})

    await api.send_message(42, "Привет", thread_id=7)

    assert json.loads(route.calls.last.request.read()) == {
        "chat_id": 42,
        "text": "Привет",
        "message_thread_id": 7,
    }


@respx.mock
async def test_copy_message_names_the_source_message(api: TelegramBotApi) -> None:
    route = respx.post(f"{ROOT}/copyMessage").respond(200, json={"ok": True, "result": {}})

    await api.copy_message(42, 5, 9)

    assert json.loads(route.calls.last.request.read()) == {
        "chat_id": 42,
        "from_chat_id": 5,
        "message_id": 9,
    }


@respx.mock
async def test_create_forum_topic_returns_the_thread_id(api: TelegramBotApi) -> None:
    respx.post(f"{ROOT}/createForumTopic").respond(
        200, json={"ok": True, "result": {"message_thread_id": 357, "name": "x"}}
    )

    assert await api.create_forum_topic(-100, "Обращение №1") == 357


@respx.mock
async def test_create_forum_topic_without_a_thread_id_is_rejected(api: TelegramBotApi) -> None:
    respx.post(f"{ROOT}/createForumTopic").respond(200, json={"ok": True, "result": {}})

    with pytest.raises(TelegramRejectedError):
        await api.create_forum_topic(-100, "x")


@respx.mock
async def test_closing_an_already_closed_topic_is_not_an_error(api: TelegramBotApi) -> None:
    respx.post(f"{ROOT}/closeForumTopic").respond(
        400, json={"ok": False, "error_code": 400, "description": "Bad Request: TOPIC_NOT_MODIFIED"}
    )

    await api.close_forum_topic(-100, 7)


@respx.mock
async def test_closing_a_topic_fails_on_other_rejections(api: TelegramBotApi) -> None:
    respx.post(f"{ROOT}/closeForumTopic").respond(
        400, json={"ok": False, "error_code": 400, "description": "Bad Request: chat not found"}
    )

    with pytest.raises(TelegramRejectedError):
        await api.close_forum_topic(-100, 7)


@respx.mock
@pytest.mark.parametrize("status", [429, 500, 503])
async def test_rate_limits_and_server_errors_are_transient(
    api: TelegramBotApi, status: int
) -> None:
    respx.post(f"{ROOT}/sendMessage").respond(status, json={"ok": False, "description": "x"})

    with pytest.raises(TelegramTransientError):
        await api.send_message(1, "text")


@respx.mock
async def test_network_errors_are_transient(api: TelegramBotApi) -> None:
    respx.post(f"{ROOT}/sendMessage").mock(side_effect=httpx.ConnectError("down"))

    with pytest.raises(TelegramTransientError):
        await api.send_message(1, "text")


@respx.mock
async def test_a_client_error_is_a_rejection(api: TelegramBotApi) -> None:
    respx.post(f"{ROOT}/sendMessage").respond(
        403, json={"ok": False, "error_code": 403, "description": "Forbidden: bot was blocked"}
    )

    with pytest.raises(TelegramRejectedError, match="blocked"):
        await api.send_message(1, "text")


@respx.mock
async def test_failures_are_logged_without_the_token_or_the_text(api: TelegramBotApi) -> None:
    respx.post(f"{ROOT}/sendMessage").respond(500, json={"ok": False})

    with capture_logs() as logs, pytest.raises(TelegramTransientError):
        await api.send_message(1, "приватный текст обращения")

    assert TOKEN not in str(logs)
    assert "приватный текст" not in str(logs)


@respx.mock
async def test_set_webhook_sends_the_secret_and_only_messages(api: TelegramBotApi) -> None:
    route = respx.post(f"{ROOT}/setWebhook").respond(200, json={"ok": True, "result": True})

    await api.set_webhook("https://api.example.com/hook", "s" * 20)

    assert json.loads(route.calls.last.request.read()) == {
        "url": "https://api.example.com/hook",
        "secret_token": "s" * 20,
        "allowed_updates": ["message"],
    }


@respx.mock
async def test_chat_details_are_validated(api: TelegramBotApi) -> None:
    respx.post(f"{ROOT}/getChat").respond(
        200, json={"ok": True, "result": {"id": -100, "type": "supergroup", "is_forum": True}}
    )

    chat = await api.get_chat(-100)

    assert chat.is_forum
    assert chat.username is None


@respx.mock
async def test_an_unexpected_chat_payload_is_rejected(api: TelegramBotApi) -> None:
    respx.post(f"{ROOT}/getChat").respond(200, json={"ok": True, "result": {"unexpected": 1}})

    with pytest.raises(TelegramRejectedError):
        await api.get_chat(-100)


async def test_the_factory_builds_a_client_only_when_a_token_is_set() -> None:
    complete = Settings(
        telegram_bot_token=TOKEN,
        telegram_webhook_secret="w" * 20,
        support_group_id=-100,
        support_owner_id=7,
    )
    disabled = Settings(
        telegram_bot_token=None,
        telegram_webhook_secret=None,
        support_group_id=None,
        support_owner_id=None,
    )
    async with httpx.AsyncClient() as http_client:
        assert build_telegram_api(disabled, http_client) is None
        assert build_telegram_api(complete, http_client) is not None
