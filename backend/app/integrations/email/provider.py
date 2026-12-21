from dataclasses import dataclass
from typing import Protocol


class EmailDeliveryError(Exception):
    pass


class TransientEmailError(EmailDeliveryError):
    pass


class PermanentEmailError(EmailDeliveryError):
    pass


@dataclass(frozen=True, slots=True)
class EmailMessage:
    recipient: str
    subject: str
    body: str
    idempotency_key: str | None = None


class EmailSender(Protocol):
    async def send(self, message: EmailMessage) -> None: ...
