import httpx
import structlog

from app.integrations.email.provider import (
    EmailMessage,
    PermanentEmailError,
    TransientEmailError,
)

SEND_URL = "https://api.resend.com/emails"
REQUEST_TIMEOUT_SECONDS = 10.0
TRANSIENT_STATUSES = frozenset({429, 500, 502, 503, 504})
IDEMPOTENCY_HEADER = "Idempotency-Key"

logger = structlog.get_logger()


def _error_name(response: httpx.Response) -> str | None:
    try:
        body = response.json()
    except ValueError:
        return None
    name = body.get("name") if isinstance(body, dict) else None
    return name if isinstance(name, str) else None


class ResendEmailSender:
    def __init__(self, http_client: httpx.AsyncClient, api_key: str, sender: str) -> None:
        self._http_client = http_client
        self._api_key = api_key
        self._sender = sender

    async def send(self, message: EmailMessage) -> None:
        payload = {
            "from": self._sender,
            "to": [message.recipient],
            "subject": message.subject,
            "text": message.body,
        }
        headers = {"Authorization": f"Bearer {self._api_key}"}
        if message.idempotency_key is not None:
            headers[IDEMPOTENCY_HEADER] = message.idempotency_key
        try:
            response = await self._http_client.post(
                SEND_URL, json=payload, headers=headers, timeout=REQUEST_TIMEOUT_SECONDS
            )
        except httpx.HTTPError as error:
            logger.error("email_delivery_failed", reason=type(error).__name__)
            raise TransientEmailError from error
        if response.is_error:
            logger.error(
                "email_delivery_failed",
                status=response.status_code,
                error_name=_error_name(response),
            )
            if response.status_code in TRANSIENT_STATUSES:
                raise TransientEmailError
            raise PermanentEmailError
        logger.info("email_delivered", status=response.status_code)
