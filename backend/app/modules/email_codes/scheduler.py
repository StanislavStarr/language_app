from typing import Protocol
from uuid import UUID

from app.core.deferral import defer_logged
from app.modules.email_codes.jobs import send_email_code


class CodeScheduler(Protocol):
    async def schedule(self, code_id: UUID) -> None: ...


class EmailCodeScheduler:
    async def schedule(self, code_id: UUID) -> None:
        await defer_logged(
            "email_code_not_scheduled",
            code_id,
            lambda: send_email_code.defer_async(code_id=str(code_id)),
        )
