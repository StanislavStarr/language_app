from uuid import UUID

from procrastinate import RetryStrategy

from app.core.clock import utc_now
from app.core.config import get_settings
from app.core.job_runtime import current_runtime
from app.core.jobs import jobs_app
from app.integrations.email.provider import TransientEmailError
from app.modules.email_codes.constants import EMAIL_CODE_MAX_SEND_ATTEMPTS
from app.modules.email_codes.delivery import EmailCodeDelivery
from app.modules.email_codes.repository import EmailCodeRepository

EMAIL_RETRY = RetryStrategy(
    max_attempts=EMAIL_CODE_MAX_SEND_ATTEMPTS,
    exponential_wait=5,
    retry_exceptions=[TransientEmailError],
)


@jobs_app.task(name="send_email_code", queue="email", retry=EMAIL_RETRY)
async def send_email_code(code_id: str) -> None:
    runtime = current_runtime()
    async with runtime.session_factory() as session:
        delivery = EmailCodeDelivery(
            session,
            EmailCodeRepository(session),
            runtime.email,
            utc_now,
            get_settings().jwt_secret.get_secret_value(),
        )
        await delivery.deliver(UUID(code_id))
