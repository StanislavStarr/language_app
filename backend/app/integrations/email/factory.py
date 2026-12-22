import httpx

from app.core.config import Settings
from app.integrations.email.logging_sender import LoggingEmailSender
from app.integrations.email.provider import EmailSender
from app.integrations.email.resend import ResendEmailSender


def build_email_sender(settings: Settings, http_client: httpx.AsyncClient) -> EmailSender:
    if settings.log_emails_instead_of_sending or settings.resend_api_key is None:
        return LoggingEmailSender()
    return ResendEmailSender(
        http_client, settings.resend_api_key.get_secret_value(), settings.email_from
    )
