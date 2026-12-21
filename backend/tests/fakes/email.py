import re
from uuid import UUID

from app.integrations.email.provider import EmailDeliveryError, EmailMessage
from app.modules.email_codes.delivery import EmailCodeDelivery

CODE_PATTERN = re.compile(r"\b(\d{6})\b")


class FakeEmailSender:
    def __init__(self) -> None:
        self.sent: list[EmailMessage] = []
        self.failures: list[EmailDeliveryError] = []

    async def send(self, message: EmailMessage) -> None:
        if self.failures:
            raise self.failures.pop(0)
        self.sent.append(message)

    def to(self, recipient: str) -> list[EmailMessage]:
        return [message for message in self.sent if message.recipient == recipient]

    def last_code(self, recipient: str) -> str:
        match = CODE_PATTERN.search(self.to(recipient)[-1].body)
        assert match is not None
        return match.group(1)


OUTBOX = FakeEmailSender()


class DeliveringEmailCodeScheduler:
    def __init__(self, delivery: EmailCodeDelivery) -> None:
        self._delivery = delivery
        self.scheduled: list[UUID] = []

    async def schedule(self, code_id: UUID) -> None:
        self.scheduled.append(code_id)
        await self._delivery.deliver(code_id)
