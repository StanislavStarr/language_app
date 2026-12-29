import secrets
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Header, Request

from app.core.clock import Clock, get_clock
from app.core.config import get_settings
from app.core.database import SessionDep
from app.core.rate_limit import SlidingWindowRateLimiter
from app.integrations.telegram.provider import TelegramApi
from app.modules.support.config import SupportConfig
from app.modules.support.constants import WEBHOOK_SECRET_HEADER, WEBHOOK_SECRET_MAX_LENGTH
from app.modules.support.exceptions import InvalidWebhookSecretError, SupportDisabledError
from app.modules.support.relay import SupportRelay
from app.modules.support.repository import SupportRepository
from app.modules.support.service import SupportService


@dataclass(frozen=True, slots=True)
class EnabledSupport:
    config: SupportConfig
    telegram: TelegramApi


def get_support_config() -> SupportConfig | None:
    settings = get_settings()
    if (
        settings.telegram_webhook_secret is None
        or settings.support_group_id is None
        or settings.support_owner_id is None
    ):
        return None
    return SupportConfig(
        group_id=settings.support_group_id,
        owner_id=settings.support_owner_id,
        webhook_secret=settings.telegram_webhook_secret.get_secret_value(),
    )


def get_telegram_api(request: Request) -> TelegramApi | None:
    telegram: TelegramApi | None = request.app.state.telegram
    return telegram


def get_support_rate_limiter(request: Request) -> SlidingWindowRateLimiter:
    limiter: SlidingWindowRateLimiter = request.app.state.support_rate_limiter
    return limiter


def get_enabled_support(
    config: Annotated[SupportConfig | None, Depends(get_support_config)],
    telegram: Annotated[TelegramApi | None, Depends(get_telegram_api)],
) -> EnabledSupport:
    if config is None or telegram is None:
        raise SupportDisabledError
    return EnabledSupport(config, telegram)


def verify_webhook_secret(
    support: Annotated[EnabledSupport, Depends(get_enabled_support)],
    secret: Annotated[
        str | None, Header(alias=WEBHOOK_SECRET_HEADER, max_length=WEBHOOK_SECRET_MAX_LENGTH)
    ] = None,
) -> None:
    expected = support.config.webhook_secret.encode()
    if secret is None or not secrets.compare_digest(secret.encode(), expected):
        raise InvalidWebhookSecretError


def get_support_service(
    session: SessionDep,
    support: Annotated[EnabledSupport, Depends(get_enabled_support)],
    limiter: Annotated[SlidingWindowRateLimiter, Depends(get_support_rate_limiter)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> SupportService:
    repository = SupportRepository(session)
    relay = SupportRelay(repository, support.telegram, limiter, support.config)
    return SupportService(session, repository, relay, clock)


type SupportServiceDep = Annotated[SupportService, Depends(get_support_service)]
