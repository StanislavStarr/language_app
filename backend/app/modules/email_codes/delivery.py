from dataclasses import replace
from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import Clock
from app.integrations.email.provider import EmailSender
from app.modules.email_codes.code import derive_code
from app.modules.email_codes.messages import build_code_message
from app.modules.email_codes.models import EmailCode
from app.modules.email_codes.repository import EmailCodeRepository


class EmailCodeDelivery:
    def __init__(
        self,
        session: AsyncSession,
        repository: EmailCodeRepository,
        sender: EmailSender,
        clock: Clock,
        signing_key: str,
    ) -> None:
        self._session = session
        self._repository = repository
        self._sender = sender
        self._clock = clock
        self._signing_key = signing_key

    async def deliver(self, code_id: UUID) -> None:
        code = await self._repository.find(code_id)
        if code is None or not self._is_pending(code, self._clock()):
            return
        code_text = derive_code(self._signing_key, code.salt)
        message = build_code_message(code.purpose, code.email, code_text)
        await self._session.commit()
        await self._sender.send(replace(message, idempotency_key=str(code_id)))
        await self._repository.mark_sent(code_id, self._clock())
        await self._session.commit()

    def _is_pending(self, code: EmailCode, now: datetime) -> bool:
        return code.sent_at is None and code.consumed_at is None and code.expires_at > now
