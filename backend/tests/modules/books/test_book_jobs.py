from uuid import uuid4

from app.core.job_runtime import installed_runtime
from app.core.jobs import is_final_attempt
from app.integrations.nlp.provider import LemmaCandidate, Span
from app.modules.books.enums import BookErrorCode, BookFormat, BookStatus
from app.modules.books.jobs import BOOK_MAX_RETRIES
from app.modules.books.models import Book
from app.modules.books.scheduler import BookScheduler
from httpx import AsyncClient
from procrastinate import App
from procrastinate.testing import InMemoryConnector
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_user, make_premium
from tests.fakes.embeddings import UnavailableEmbeddings
from tests.fakes.job_runtime import runtime_over
from tests.fakes.scheduler import RecordingBookScheduler
from tests.modules.books.book_samples import TXT, new_headers, upload
from tests.modules.books.parsers.book_builders import build_epub, english_paragraphs
from tests.modules.books.processing_setup import stored_book

CHAPTERS = [("The Arrival", english_paragraphs(3)), ("The Departure", english_paragraphs(2, 2))]


class ExplodingAnalyzer:
    async def split_sentences(self, _text: str) -> list[Span]:
        raise RuntimeError("model crashed")

    async def lemma_candidates(
        self, _sentence: str, _char_start: int, _char_end: int
    ) -> list[LemmaCandidate]:
        raise RuntimeError("model crashed")


def test_only_the_last_attempt_may_settle_the_book_as_failed() -> None:
    attempts = range(BOOK_MAX_RETRIES + 1)

    assert [is_final_attempt(made, BOOK_MAX_RETRIES) for made in attempts] == [
        False,
        False,
        False,
        True,
    ]


async def test_the_worker_parses_the_book_and_then_marks_it_ready(
    db_session: AsyncSession, in_memory_jobs: App
) -> None:
    owner = (await create_user(db_session)).id
    await make_premium(db_session, owner)
    book_id = await stored_book(db_session, build_epub(CHAPTERS), BookFormat.EPUB, owner)

    with installed_runtime(runtime_over(db_session)):
        async with in_memory_jobs.open_async():
            await BookScheduler().schedule_parse(book_id)
            await in_memory_jobs.run_worker_async(wait=False)
            await in_memory_jobs.run_worker_async(wait=False)

    connector = in_memory_jobs.connector
    assert isinstance(connector, InMemoryConnector)
    assert sorted(job["task_name"] for job in connector.jobs.values()) == [
        "index_book",
        "parse_book",
    ]
    assert {job["status"] for job in connector.jobs.values()} == {"succeeded"}
    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.status == BookStatus.READY


async def test_an_unexpected_crash_is_retried_and_settles_as_failed_on_the_last_attempt(
    db_session: AsyncSession, in_memory_jobs: App
) -> None:
    owner = (await create_user(db_session)).id
    book_id = await stored_book(db_session, build_epub(CHAPTERS), BookFormat.EPUB, owner)
    connector = in_memory_jobs.connector
    assert isinstance(connector, InMemoryConnector)

    with installed_runtime(runtime_over(db_session, analyzer=ExplodingAnalyzer())):
        await BookScheduler().schedule_parse(book_id)
        await in_memory_jobs.run_worker_async(wait=False)
        [job] = connector.jobs.values()
        first = (job["status"], job["attempts"])
        job["attempts"] = BOOK_MAX_RETRIES
        job["scheduled_at"] = None
        job["status"] = "todo"
        await in_memory_jobs.run_worker_async(wait=False)

    assert first == ("todo", 1)
    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert (book.status, book.error_code) == (BookStatus.FAILED, BookErrorCode.PROCESSING_FAILED)


async def test_uploading_a_book_schedules_its_processing_once(
    client: AsyncClient, book_scheduler: RecordingBookScheduler
) -> None:
    headers = await new_headers(client)

    created = await upload(client, headers, "a.txt", TXT)
    repeated = await upload(client, headers, "again.txt", TXT)
    refused = await upload(client, headers, "b.pdf", b"%PDF")

    assert (created.status_code, repeated.status_code, refused.status_code) == (201, 200, 415)
    assert [str(book_id) for book_id in book_scheduler.parsed] == [created.json()["id"]]


async def test_a_deleted_book_leaves_no_job_side_effects(
    db_session: AsyncSession, in_memory_jobs: App
) -> None:
    with installed_runtime(runtime_over(db_session)):
        await BookScheduler().schedule_parse(uuid4())
        await in_memory_jobs.run_worker_async(wait=False)

    connector = in_memory_jobs.connector
    assert isinstance(connector, InMemoryConnector)
    assert {job["status"] for job in connector.jobs.values()} == {"succeeded"}


async def test_a_failing_embedding_provider_fails_the_book_after_the_last_attempt(
    db_session: AsyncSession, in_memory_jobs: App
) -> None:
    owner = (await create_user(db_session)).id
    await make_premium(db_session, owner)
    book_id = await stored_book(db_session, build_epub(CHAPTERS), BookFormat.EPUB, owner)
    connector = in_memory_jobs.connector
    assert isinstance(connector, InMemoryConnector)
    runtime = runtime_over(db_session, embeddings=UnavailableEmbeddings())

    with installed_runtime(runtime):
        await BookScheduler().schedule_parse(book_id)
        await in_memory_jobs.run_worker_async(wait=False)
        [index_job] = [job for job in connector.jobs.values() if job["task_name"] == "index_book"]
        status_between_attempts = (
            await db_session.get_one(Book, book_id, populate_existing=True)
        ).status
        index_job["attempts"] = BOOK_MAX_RETRIES
        index_job["scheduled_at"] = None
        index_job["status"] = "todo"
        await in_memory_jobs.run_worker_async(wait=False)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert status_between_attempts == BookStatus.INDEXING
    assert (book.status, book.error_code) == (BookStatus.FAILED, BookErrorCode.PROCESSING_FAILED)


async def test_the_worker_does_not_index_the_book_of_a_free_reader(
    db_session: AsyncSession, in_memory_jobs: App
) -> None:
    owner = (await create_user(db_session)).id
    book_id = await stored_book(db_session, build_epub(CHAPTERS), BookFormat.EPUB, owner)
    runtime = runtime_over(db_session, embeddings=UnavailableEmbeddings())

    with installed_runtime(runtime):
        async with in_memory_jobs.open_async():
            await BookScheduler().schedule_parse(book_id)
            await in_memory_jobs.run_worker_async(wait=False)

    connector = in_memory_jobs.connector
    assert isinstance(connector, InMemoryConnector)
    assert [job["task_name"] for job in connector.jobs.values()] == ["parse_book"]
    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.status == BookStatus.READY
