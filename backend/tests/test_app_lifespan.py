from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager

import app.main as main_module
import pytest
from app.core.config import Settings, get_settings
from app.core.job_runtime import current_runtime
from app.integrations.ai.budget import BudgetedAIProvider
from app.main import create_app
from fastapi import FastAPI
from sqlalchemy import text


@asynccontextmanager
async def no_jobs(_jobs: object, _settings: Settings) -> AsyncIterator[None]:
    yield


@pytest.fixture
def application(monkeypatch: pytest.MonkeyPatch, test_database_url: str) -> Iterator[FastAPI]:
    with monkeypatch.context() as patch:
        patch.setattr(main_module, "run_jobs", no_jobs)
        patch.setenv("DATABASE_URL", test_database_url)
        patch.delenv("OPENAI_API_KEY", raising=False)
        patch.delenv("OPENAI_MODEL", raising=False)
        get_settings.cache_clear()
        yield create_app()
    get_settings.cache_clear()


async def test_startup_opens_the_database_and_installs_the_job_runtime(
    application: FastAPI,
) -> None:
    async with application.router.lifespan_context(application):
        async with application.state.session_factory() as session:
            assert (await session.execute(text("select 1"))).scalar_one() == 1
        runtime = current_runtime()
        assert runtime.session_factory is application.state.session_factory
        assert application.state.lexicon_providers.analyzer is not None


async def test_the_job_runtime_is_removed_after_shutdown(application: FastAPI) -> None:
    async with application.router.lifespan_context(application):
        pass

    with pytest.raises(RuntimeError):
        current_runtime()


async def test_a_configured_ai_provider_is_budgeted_at_startup(
    monkeypatch: pytest.MonkeyPatch, test_database_url: str
) -> None:
    with monkeypatch.context() as patch:
        patch.setattr(main_module, "run_jobs", no_jobs)
        patch.setenv("DATABASE_URL", test_database_url)
        patch.setenv("OPENAI_API_KEY", "test-key")
        patch.setenv("OPENAI_MODEL", "test-model")
        get_settings.cache_clear()
        application = create_app()
        async with application.router.lifespan_context(application):
            assert isinstance(application.state.lexicon_providers.ai.advanced, BudgetedAIProvider)
    get_settings.cache_clear()
