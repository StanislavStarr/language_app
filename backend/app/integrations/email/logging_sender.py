import structlog

from app.integrations.email.provider import EmailMessage

logger = structlog.get_logger()


class LoggingEmailSender:
    async def send(self, message: EmailMessage) -> None:
        logger.info(
            "email_logged_instead_of_sent",
            recipient=message.recipient,
            subject=message.subject,
            body=message.body,
        )
