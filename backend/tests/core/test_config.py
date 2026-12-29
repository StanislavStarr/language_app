import pytest
from app.core.config import Settings
from pydantic import ValidationError


def test_production_requires_custom_jwt_secret() -> None:
    with pytest.raises(ValidationError):
        Settings(app_env="production")


def test_production_accepts_custom_jwt_secret_and_email_key() -> None:
    settings = Settings(app_env="production", jwt_secret="p" * 40, resend_api_key="re_key")

    assert settings.jwt_secret.get_secret_value() == "p" * 40


def test_production_accepts_logged_emails_without_a_key() -> None:
    settings = Settings(
        app_env="production",
        jwt_secret="p" * 40,
        resend_api_key=None,
        log_emails_instead_of_sending=True,
    )

    assert settings.log_emails_instead_of_sending


def test_production_requires_an_email_delivery_key() -> None:
    with pytest.raises(ValidationError):
        Settings(app_env="production", jwt_secret="p" * 40, resend_api_key=None)


def test_short_jwt_secret_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "short")

    with pytest.raises(ValidationError):
        Settings()


def test_support_settings_may_be_all_empty() -> None:
    settings = Settings(
        telegram_bot_token=None,
        telegram_webhook_secret=None,
        support_group_id=None,
        support_owner_id=None,
    )

    assert settings.telegram_bot_token is None


def test_support_settings_must_be_set_together() -> None:
    with pytest.raises(ValidationError, match="must be set together"):
        Settings(
            telegram_bot_token="123456:token",  # noqa: S106
            telegram_webhook_secret=None,
            support_group_id=-100,
            support_owner_id=7,
        )


def test_the_webhook_secret_must_use_the_characters_telegram_allows() -> None:
    with pytest.raises(ValidationError):
        Settings(
            telegram_bot_token="123456:token",  # noqa: S106
            telegram_webhook_secret="not allowed secret!",  # noqa: S106
            support_group_id=-100,
            support_owner_id=7,
        )
