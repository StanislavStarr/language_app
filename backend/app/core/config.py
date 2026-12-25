from functools import lru_cache
from pathlib import Path
from typing import Literal, Self

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
DEFAULT_JWT_SECRET = "local-development-only-jwt-secret-change-me"  # noqa: S105

POSTGRES_URL_PREFIXES = ("postgres://", "postgresql://")
PSYCOPG_URL_PREFIX = "postgresql+psycopg://"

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
    daily_limit_enrichment_free: int = Field(default=15, ge=0)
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


@lru_cache
def get_settings() -> Settings:
    return Settings()
