from fastapi import status

from app.core.errors import AppError


class SupportDisabledError(AppError):
    code = "support_disabled"
    status_code = status.HTTP_404_NOT_FOUND

    def __init__(self) -> None:
        super().__init__("Support bot is not configured")


class InvalidWebhookSecretError(AppError):
    code = "invalid_webhook_secret"
    status_code = status.HTTP_403_FORBIDDEN

    def __init__(self) -> None:
        super().__init__("Invalid webhook secret")


class SupportTemporarilyUnavailableError(AppError):
    code = "support_unavailable"
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    def __init__(self) -> None:
        super().__init__("Telegram is temporarily unavailable")
