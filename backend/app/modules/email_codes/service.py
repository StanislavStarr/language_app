import hmac
from datetime import datetime
from uuid import UUID

from app.core.clock import Clock
from app.modules.email_codes.code import derive_code, generate_salt
from app.modules.email_codes.constants import (
    CODE_FAILURES_PER_HOUR,
    CODE_HOUR,
    CODE_MAX_ATTEMPTS,
    CODE_RESEND_INTERVAL,
    CODE_TTL,
    CODES_PER_HOUR,
)
from app.modules.email_codes.enums import EmailCodePurpose
from app.modules.email_codes.models import EmailCode
from app.modules.email_codes.repository import EmailCodeRepository


class EmailCodeService:
    def __init__(self, repository: EmailCodeRepository, clock: Clock, signing_key: str) -> None:
        self._repository = repository
        self._clock = clock
        self._signing_key = signing_key

    async def issue(self, user_id: UUID, email: str, purpose: EmailCodePurpose) -> UUID | None:
        now = self._clock()
        await self._repository.lock_user_purpose(user_id, purpose)
        await self._repository.delete_created_before(user_id, now - CODE_HOUR)
        recent = await self._repository.creation_times_since(user_id, purpose, now - CODE_HOUR)
        sent = await self._repository.sent_count_since(user_id, purpose, now - CODE_HOUR)
        if self._is_throttled(recent, sent, now):
            return None
        await self._repository.consume_unconsumed(user_id, purpose, now)
        code = EmailCode(
            user_id=user_id,
            email=email,
            purpose=purpose,
            salt=generate_salt(),
            expires_at=now + CODE_TTL,
            created_at=now,
        )
        await self._repository.add(code)
        return code.id

    async def consume_if_valid(
        self, user_id: UUID, purpose: EmailCodePurpose, submitted: str
    ) -> bool:
        now = self._clock()
        code = await self._repository.find_latest_unconsumed_for_update(user_id, purpose)
        if code is None or code.expires_at <= now or code.attempts >= CODE_MAX_ATTEMPTS:
            return False
        failures = await self._repository.failed_attempts_since(user_id, purpose, now - CODE_HOUR)
        if failures >= CODE_FAILURES_PER_HOUR:
            return False
        if not hmac.compare_digest(derive_code(self._signing_key, code.salt), submitted):
            code.attempts += 1
            return False
        code.consumed_at = now
        return True

    def _is_throttled(self, recent: list[datetime], sent: int, now: datetime) -> bool:
        too_soon = bool(recent) and now - recent[-1] < CODE_RESEND_INTERVAL
        return too_soon or sent >= CODES_PER_HOUR
