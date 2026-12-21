from collections.abc import Callable, Iterator
from contextlib import AbstractAsyncContextManager, contextmanager
from contextvars import ContextVar
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.ai.provider import AIProvider
from app.integrations.email.provider import EmailSender
from app.integrations.embeddings.provider import EmbeddingProvider
from app.integrations.nlp.provider import TextAnalyzer


@dataclass(frozen=True, slots=True)
class JobRuntime:
    session_factory: Callable[[], AbstractAsyncContextManager[AsyncSession]]
    ai: AIProvider | None
    analyzer: TextAnalyzer
    email: EmailSender
    embeddings: EmbeddingProvider | None = None


_installed: ContextVar[JobRuntime | None] = ContextVar("job_runtime", default=None)


@contextmanager
def installed_runtime(runtime: JobRuntime) -> Iterator[None]:
    token = _installed.set(runtime)
    try:
        yield
    finally:
        _installed.reset(token)


def current_runtime() -> JobRuntime:
    runtime = _installed.get()
    if runtime is None:
        message = "job runtime is not installed"
        raise RuntimeError(message)
    return runtime
