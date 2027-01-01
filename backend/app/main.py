from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import timedelta

import httpx
from fastapi import FastAPI

from app.api import api_router
from app.core import health
from app.core.config import Settings, get_settings
from app.core.database import create_engine, create_session_factory
from app.core.errors import ErrorResponse, register_error_handlers
from app.core.job_runtime import JobRuntime, installed_runtime
from app.core.jobs import jobs_app, run_jobs
from app.core.logging import RequestContextMiddleware, configure_logging
from app.core.rate_limit import SlidingWindowRateLimiter
from app.core.security_headers import SecurityHeadersMiddleware
from app.integrations.email.factory import build_email_sender
from app.integrations.embeddings.factory import build_embedding_provider
from app.integrations.telegram.factory import build_telegram_api
from app.modules.auth.rate_limits import build_mail_rate_limiter
from app.modules.lexicon.providers import build_lexicon_providers, with_token_budget
from app.modules.support.constants import SUPPORT_MESSAGES_PER_MINUTE


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    engine = create_engine(settings.database_url)
    app.state.session_factory = create_session_factory(engine)
    try:
        async with httpx.AsyncClient() as http_client:
            providers = build_lexicon_providers(settings, http_client)
            providers = with_token_budget(providers, app.state.session_factory, settings)
            app.state.embeddings = build_embedding_provider(settings)
            app.state.telegram = build_telegram_api(settings, http_client)
            app.state.lexicon_providers = providers
            runtime = JobRuntime(
                app.state.session_factory,
                providers.ai,
                providers.analyzer,
                build_email_sender(settings, http_client),
                app.state.embeddings,
            )
            with installed_runtime(runtime):
                async with run_jobs(jobs_app, settings):
                    yield
    finally:
        await engine.dispose()


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings.log_level)
    production = settings.app_env == "production"

    app = FastAPI(
        title="English Reader & Vocabulary",
        lifespan=lifespan,
        responses={422: {"model": ErrorResponse}},
        docs_url=None if production else "/docs",
        redoc_url=None if production else "/redoc",
        openapi_url=None if production else "/openapi.json",
    )
    app.state.embeddings = None
    app.state.telegram = None
    app.state.support_rate_limiter = SlidingWindowRateLimiter(
        SUPPORT_MESSAGES_PER_MINUTE, timedelta(minutes=1)
    )
    app.state.rate_limiter = SlidingWindowRateLimiter(
        settings.rate_limit_per_minute, timedelta(minutes=1)
    )
    app.state.mail_rate_limiter = build_mail_rate_limiter()
    app.add_middleware(SecurityHeadersMiddleware, hsts=production)
    app.add_middleware(RequestContextMiddleware)
    register_error_handlers(app)
    app.include_router(health.router)
    app.include_router(api_router)
    return app


app = create_app()
