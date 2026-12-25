from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from app.core.job_runtime import JobRuntime
from app.integrations.ai.provider import AIProvider
from app.integrations.email.provider import EmailSender
from app.integrations.embeddings.provider import EmbeddingProvider
from app.integrations.nlp.provider import TextAnalyzer
from sqlalchemy.ext.asyncio import AsyncSession

from tests.fakes.ai_providers import same_ai_for_every_plan
from tests.fakes.email import FakeEmailSender
from tests.fakes.nlp import FakeTextAnalyzer


def runtime_over(
    session: AsyncSession,
    ai: AIProvider | None = None,
    analyzer: TextAnalyzer | None = None,
    embeddings: EmbeddingProvider | None = None,
    email: EmailSender | None = None,
) -> JobRuntime:
    @asynccontextmanager
    async def factory() -> AsyncIterator[AsyncSession]:
        yield session

    return JobRuntime(
        factory,
        same_ai_for_every_plan(ai),
        analyzer or FakeTextAnalyzer(),
        email or FakeEmailSender(),
        embeddings,
    )
