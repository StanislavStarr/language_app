from typing import Annotated

from fastapi import Depends

from app.core.clock import Clock, get_clock
from app.core.config import get_settings
from app.core.database import SessionDep
from app.modules.email_codes.repository import EmailCodeRepository
from app.modules.email_codes.scheduler import EmailCodeScheduler
from app.modules.email_codes.service import EmailCodeService


def get_email_code_scheduler() -> EmailCodeScheduler:
    return EmailCodeScheduler()


def get_email_code_service(
    session: SessionDep, clock: Annotated[Clock, Depends(get_clock)]
) -> EmailCodeService:
    return EmailCodeService(
        EmailCodeRepository(session), clock, get_settings().jwt_secret.get_secret_value()
    )


type EmailCodeServiceDep = Annotated[EmailCodeService, Depends(get_email_code_service)]
type EmailCodeSchedulerDep = Annotated[EmailCodeScheduler, Depends(get_email_code_scheduler)]
