import json
from collections.abc import AsyncIterator
from dataclasses import replace

import httpx
import pytest
import respx
from app.core.config import Settings
from app.integrations.email.factory import build_email_sender
from app.integrations.email.logging_sender import LoggingEmailSender
from app.integrations.email.provider import (
    EmailDeliveryError,
    EmailMessage,
    PermanentEmailError,
    TransientEmailError,
)
from app.integrations.email.resend import SEND_URL, ResendEmailSender
from structlog.testing import capture_logs

MESSAGE = EmailMessage(recipient="reader@example.com", subject="Тема", body="Текст")


@pytest.fixture
async def client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient() as http_client:
        yield http_client


@respx.mock
async def test_the_message_is_posted_with_the_key_and_the_sender(client: httpx.AsyncClient) -> None:
    route = respx.post(SEND_URL).respond(200, json={"id": "1"})

    await ResendEmailSender(client, "re_key", "app@example.com").send(MESSAGE)

    request = route.calls.last.request
    assert request.headers["Authorization"] == "Bearer re_key"
    assert json.loads(request.read()) == {
        "from": "app@example.com",
        "to": ["reader@example.com"],
        "subject": "Тема",
        "text": "Текст",
    }


@respx.mock
@pytest.mark.parametrize(
    ("status", "error"),
    [
        (429, TransientEmailError),
        (500, TransientEmailError),
        (503, TransientEmailError),
        (400, PermanentEmailError),
        (403, PermanentEmailError),
        (422, PermanentEmailError),
    ],
)
async def test_an_error_status_is_transient_or_permanent(
    client: httpx.AsyncClient, status: int, error: type[EmailDeliveryError]
) -> None:
    respx.post(SEND_URL).respond(status, json={"message": "no"})

    with pytest.raises(error):
        await ResendEmailSender(client, "re_key", "app@example.com").send(MESSAGE)


@respx.mock
async def test_the_idempotency_key_is_sent_as_a_header(client: httpx.AsyncClient) -> None:
    route = respx.post(SEND_URL).respond(200, json={"id": "1"})

    await ResendEmailSender(client, "re_key", "app@example.com").send(
        replace(MESSAGE, idempotency_key="code-1")
    )

    assert route.calls.last.request.headers["Idempotency-Key"] == "code-1"


@respx.mock
async def test_the_log_has_neither_the_address_nor_the_code(client: httpx.AsyncClient) -> None:
    respx.post(SEND_URL).respond(500, json={"message": "no"})
    message = replace(MESSAGE, body="Код 123456")

    with capture_logs() as logs, pytest.raises(TransientEmailError):
        await ResendEmailSender(client, "re_key", "app@example.com").send(message)

    assert "reader@example.com" not in str(logs)
    assert "123456" not in str(logs)


@respx.mock
async def test_a_network_failure_is_transient(client: httpx.AsyncClient) -> None:
    respx.post(SEND_URL).mock(side_effect=httpx.ConnectTimeout("slow"))

    with pytest.raises(TransientEmailError):
        await ResendEmailSender(client, "re_key", "app@example.com").send(MESSAGE)


async def test_without_a_key_the_message_is_only_logged(client: httpx.AsyncClient) -> None:
    sender = build_email_sender(Settings(resend_api_key=None), client)

    assert isinstance(sender, LoggingEmailSender)


async def test_the_switch_logs_emails_even_when_a_key_is_set(client: httpx.AsyncClient) -> None:
    settings = Settings(resend_api_key="re_key", log_emails_instead_of_sending=True)

    assert isinstance(build_email_sender(settings, client), LoggingEmailSender)


async def test_with_a_key_the_message_goes_through_resend(client: httpx.AsyncClient) -> None:
    sender = build_email_sender(Settings(resend_api_key="re_key"), client)

    assert isinstance(sender, ResendEmailSender)


@respx.mock
async def test_the_log_names_the_resend_error_without_its_message(
    client: httpx.AsyncClient,
) -> None:
    respx.post(SEND_URL).respond(
        403,
        json={
            "statusCode": 403,
            "name": "validation_error",
            "message": "Testing emails go only to your own address (reader@example.com).",
        },
    )

    with capture_logs() as logs, pytest.raises(PermanentEmailError):
        await ResendEmailSender(client, "re_key", "app@example.com").send(MESSAGE)

    assert logs[0]["error_name"] == "validation_error"
    assert "reader@example.com" not in str(logs)
