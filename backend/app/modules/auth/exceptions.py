from fastapi import status

from app.core.errors import AppError
from app.modules.auth.password_rule import PasswordRequirement


class InvalidCredentialsError(AppError):
    code = "invalid_credentials"
    status_code = status.HTTP_401_UNAUTHORIZED

    def __init__(self) -> None:
        super().__init__("Invalid e-mail or password")


class InvalidRefreshTokenError(AppError):
    code = "invalid_refresh_token"
    status_code = status.HTTP_401_UNAUTHORIZED

    def __init__(self) -> None:
        super().__init__("Refresh token is invalid or expired")


class EmailTakenError(AppError):
    code = "email_taken"
    status_code = status.HTTP_409_CONFLICT

    def __init__(self) -> None:
        super().__init__("An account with this e-mail already exists")


class WeakPasswordError(AppError):
    code = "weak_password"
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

    def __init__(self, unmet: list[PasswordRequirement]) -> None:
        super().__init__("Password does not meet the requirements", {"unmet": list(unmet)})


class TooManyAttemptsError(AppError):
    code = "too_many_attempts"
    status_code = status.HTTP_429_TOO_MANY_REQUESTS

    def __init__(self, retry_after_seconds: int) -> None:
        super().__init__(
            "Too many failed sign-in attempts",
            {"retry_after_seconds": retry_after_seconds},
            {"Retry-After": str(retry_after_seconds)},
        )


class EmailNotVerifiedError(AppError):
    code = "email_not_verified"
    status_code = status.HTTP_403_FORBIDDEN

    def __init__(self) -> None:
        super().__init__("E-mail address is not verified")


class InvalidCodeError(AppError):
    code = "invalid_code"
    status_code = status.HTTP_400_BAD_REQUEST

    def __init__(self) -> None:
        super().__init__("The code is invalid or has expired")


class TokenMissingError(AppError):
    code = "token_missing"
    status_code = status.HTTP_401_UNAUTHORIZED

    def __init__(self) -> None:
        super().__init__("Access token is missing")


class InvalidAccessTokenError(AppError):
    code = "token_invalid"
    status_code = status.HTTP_401_UNAUTHORIZED

    def __init__(self) -> None:
        super().__init__("Access token is invalid")


class ExpiredAccessTokenError(AppError):
    code = "token_expired"
    status_code = status.HTTP_401_UNAUTHORIZED

    def __init__(self) -> None:
        super().__init__("Access token has expired")
