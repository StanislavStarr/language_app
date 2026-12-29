import re
from functools import lru_cache
from pathlib import Path
from typing import Literal, Self

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
DEFAULT_JWT_SECRET = "local-development-only-jwt-secret-change-me"  # noqa: S105

POSTGRES_URL_PREFIXES = ("postgres://", "postgresql://")
PSYCOPG_URL_PREFIX = "postgresql+psycopg://"
WEBHOOK_SECRET_PATTERN = re.compile(r"[A-Za-z0-9_-]{16,256}")

type AppEnv = Literal["local", "test", "production"]
type LogLevel = Literal["DEBUG", "INFO", "WARNING", "ERROR"]
type ReasoningEffort = Literal["none", "minimal", "low", "medium", "high"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env", env_ignore_empty=True, extra="ignore"
    )

    app_env: AppEnv = "local"
    log_level: LogLevel = "INFO"
    database_url: str = "postgresql+psycopg://vocabulary:vocabulary@localhost:5432/vocabulary"
    jwt_secret: SecretStr = Field(default=SecretStr(DEFAULT_JWT_SECRET), min_length=32)
    access_token_ttl_minutes: int = Field(default=30, ge=1)
    refresh_token_ttl_days: int = Field(default=90, ge=1)
    daily_limit_ai_lookup_free: int = Field(default=15, ge=0)
    daily_limit_ai_lookup_premium: int = Field(default=100, ge=0)
    daily_limit_enrichment_free: int = Field(default=10, ge=0)
    daily_limit_enrichment_premium: int = Field(default=100, ge=0)
    daily_limit_text_translation_free: int = Field(default=3, ge=0)
    daily_limit_text_translation_premium: int = Field(default=50, ge=0)
    daily_limit_book_question_free: int = Field(default=0, ge=0)
    daily_limit_book_question_premium: int = Field(default=30, ge=0)
    daily_limit_book_upload: int = Field(default=5, ge=1)
    ai_daily_token_budget: int = Field(default=500_000, ge=1)
    rate_limit_per_minute: int = Field(default=60, ge=1)
    openai_api_key: SecretStr | None = None
    resend_api_key: SecretStr | None = None
    email_from: str = "onboarding@resend.dev"
    log_emails_instead_of_sending: bool = False
    telegram_bot_token: SecretStr | None = None
    telegram_webhook_secret: SecretStr | None = None
    support_group_id: int | None = None
    support_owner_id: int | None = None
    openai_model: str | None = None
    openai_model_free: str | None = None
    openai_reasoning_effort: ReasoningEffort | None = None
    openai_embedding_model: str = "text-embedding-3-small"
    rag_vector_candidates: int = Field(default=20, ge=1)
    rag_fts_candidates: int = Field(default=20, ge=1)
    rag_rrf_k: int = Field(default=60, ge=1)
    rag_top_k: int = Field(default=6, ge=1)
    jobs_run_in_process: bool = True
    jobs_worker_concurrency: int = Field(default=2, ge=1)

    @field_validator("database_url")
    @classmethod
    def use_the_psycopg_driver(cls, value: str) -> str:
        for prefix in POSTGRES_URL_PREFIXES:
            if value.startswith(prefix):
                return PSYCOPG_URL_PREFIX + value.removeprefix(prefix)
        return value

    @field_validator("telegram_webhook_secret")
    @classmethod
    def use_a_secret_telegram_accepts(cls, value: SecretStr | None) -> SecretStr | None:
        if value is not None and not WEBHOOK_SECRET_PATTERN.fullmatch(value.get_secret_value()):
            message = "TELEGRAM_WEBHOOK_SECRET must be 16-256 characters of A-Z, a-z, 0-9, _ or -"
            raise ValueError(message)
        return value

    @model_validator(mode="after")
    def require_custom_jwt_secret_in_production(self) -> Self:
        if (
            self.app_env == "production"
            and self.jwt_secret.get_secret_value() == DEFAULT_JWT_SECRET
        ):
            message = "JWT_SECRET must be set in production"
            raise ValueError(message)
        return self

    @model_validator(mode="after")
    def require_email_delivery_in_production(self) -> Self:
        if (
            self.app_env == "production"
            and self.resend_api_key is None
            and not self.log_emails_instead_of_sending
        ):
            message = "RESEND_API_KEY must be set in production"
            raise ValueError(message)
        return self

    @model_validator(mode="after")
    def require_complete_support_settings(self) -> Self:
        values = (
            self.telegram_bot_token,
            self.telegram_webhook_secret,
            self.support_group_id,
            self.support_owner_id,
        )
        if any(value is not None for value in values) and any(value is None for value in values):
            message = (
                "TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, SUPPORT_GROUP_ID and "
                "SUPPORT_OWNER_ID must be set together"
            )
            raise ValueError(message)
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
