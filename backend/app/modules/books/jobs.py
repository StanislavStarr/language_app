from uuid import UUID

import structlog
from procrastinate import JobContext, RetryStrategy
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deferral import defer_logged
from app.core.job_runtime import JobRuntime, current_runtime
from app.core.jobs import is_final_attempt, jobs_app
from app.modules.book_qa.indexer import build_book_indexer
from app.modules.books.owner_subscriptions import OwnerSubscriptions
from app.modules.books.processing import BookProcessing, ProcessingCollaborators
from app.modules.books.processing_repository import BookProcessingRepository
from app.modules.books.text_source import BookParagraphSource
from app.modules.events.recorder import EventRecorder
from app.modules.users.service import build_user_service

BOOK_MAX_RETRIES = 3
BOOK_RETRY = RetryStrategy(max_attempts=BOOK_MAX_RETRIES, exponential_wait=5)

logger = structlog.get_logger()


class IndexDeferral:
    async def schedule_index(self, book_id: UUID) -> bool:
        return await defer_logged(
            "book_index_not_scheduled",
            book_id,
            lambda: index_book_task.defer_async(book_id=str(book_id)),
        )


def build_processing(runtime: JobRuntime, session: AsyncSession) -> BookProcessing:
    return BookProcessing(
        session,
        BookProcessingRepository(session),
        runtime.analyzer,
        ProcessingCollaborators(
            IndexDeferral(),
            EventRecorder(session),
            build_book_indexer(session, BookParagraphSource(session), runtime.embeddings),
            OwnerSubscriptions(build_user_service(session)),
        ),
    )


async def abandon_book(runtime: JobRuntime, book_id: UUID, *, indexing: bool = False) -> None:
    try:
        async with runtime.session_factory() as session:
            processing = build_processing(runtime, session)
            if indexing:
                await processing.fail_indexing(book_id)
            else:
                await processing.fail_unexpectedly(book_id)
    except Exception:
        logger.exception("book_abandon_failed", book_id=str(book_id))


@jobs_app.task(name="parse_book", queue="books", retry=BOOK_RETRY, pass_context=True)
async def parse_book_task(context: JobContext, book_id: str) -> None:
    runtime = current_runtime()
    try:
        async with runtime.session_factory() as session:
            await build_processing(runtime, session).parse(UUID(book_id))
    except Exception:
        if is_final_attempt(context.job.attempts, BOOK_MAX_RETRIES):
            await abandon_book(runtime, UUID(book_id))
        raise


@jobs_app.task(name="index_book", queue="books", retry=BOOK_RETRY, pass_context=True)
async def index_book_task(context: JobContext, book_id: str) -> None:
    runtime = current_runtime()
    try:
        async with runtime.session_factory() as session:
            await build_processing(runtime, session).index(UUID(book_id))
    except Exception:
        if is_final_attempt(context.job.attempts, BOOK_MAX_RETRIES):
            await abandon_book(runtime, UUID(book_id), indexing=True)
        raise
