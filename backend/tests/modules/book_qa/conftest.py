from uuid import UUID

import pytest
from app.core.config import Settings
from app.modules.usage.dependencies import get_usage_service
from app.modules.usage.repository import DailyUsageRepository
from app.modules.usage.service import UsageService
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import user_id_of
from tests.fakes.embeddings import FakeEmbeddingProvider
from tests.modules.book_qa.chunk_setup import new_book, read_up_to
from tests.modules.book_qa.question_setup import (
    EARLY,
    LATE,
    MIDDLE,
    new_premium_headers,
)
from tests.modules.lexicon.conftest import install_providers  # noqa: F401


@pytest.fixture
def embeddings(app: FastAPI) -> FakeEmbeddingProvider:
    provider = FakeEmbeddingProvider()
    app.state.embeddings = provider
    return provider


@pytest.fixture
def one_question_a_day(app: FastAPI, db_session: AsyncSession) -> None:
    settings = Settings(daily_limit_book_question_premium=1)
    app.dependency_overrides[get_usage_service] = lambda: UsageService(
        db_session, DailyUsageRepository(db_session), settings
    )


class Reader:
    def __init__(self, headers: dict[str, str], user_id: UUID, book_id: UUID) -> None:
        self.headers = headers
        self.user_id = user_id
        self.book_id = book_id


@pytest.fixture
async def reader(client: AsyncClient, db_session: AsyncSession) -> Reader:
    headers = await new_premium_headers(client, db_session)
    user_id = await user_id_of(client, headers)
    book_id = await new_book(
        db_session, [(10, EARLY), (20, MIDDLE), (30, LATE)], owner=user_id, chapter_title="Down"
    )
    await read_up_to(db_session, user_id, book_id, 25)
    return Reader(headers, user_id, book_id)


@pytest.fixture(autouse=True)
def with_embeddings(embeddings: FakeEmbeddingProvider) -> FakeEmbeddingProvider:
    return embeddings
