from uuid import UUID, uuid4

import pytest
from app.modules.book_qa.models import BookChunk
from app.modules.books.enums import BookErrorCode, BookFormat, BookStatus
from app.modules.books.models import Book, BookChapter, BookParagraph, BookUpload
from app.modules.books.parsers.model import ParsedBook
from app.modules.books.processing_repository import BookProcessingRepository
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_user
from tests.modules.books.parsers.book_builders import (
    build_epub,
    build_fb2,
    english_paragraphs,
    zip_files,
)
from tests.modules.books.processing_setup import processing_for, stored_book

CHAPTERS = [("The Arrival", english_paragraphs(3)), ("The Departure", english_paragraphs(2, 2))]


async def owner_id(session: AsyncSession) -> UUID:
    return (await create_user(session)).id


async def count(session: AsyncSession, model: type) -> int:
    return int(await session.scalar(select(func.count()).select_from(model)) or 0)


async def test_a_book_is_parsed_stored_and_handed_over_to_indexing(
    db_session: AsyncSession,
) -> None:
    book_id = await stored_book(
        db_session,
        build_epub(CHAPTERS, metadata=("Tales", "Ann Writer")),
        BookFormat.EPUB,
        await owner_id(db_session),
    )
    service, scheduler = processing_for(db_session)

    await service.parse(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert (book.status, book.error_code) == (BookStatus.INDEXING, None)
    assert (book.title, book.author) == ("Tales", "Ann Writer")
    assert (book.chapter_count, book.paragraph_count) == (2, 5)
    assert book.word_count > 100
    assert await count(db_session, BookUpload) == 0
    assert scheduler.indexed == [book_id]


async def test_chapters_and_paragraphs_are_stored_in_reading_order_with_sentence_spans(
    db_session: AsyncSession,
) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    service, _ = processing_for(db_session)

    await service.parse(book_id)

    chapters = list(
        await db_session.scalars(select(BookChapter).order_by(BookChapter.chapter_index))
    )
    paragraphs = list(
        await db_session.scalars(select(BookParagraph).order_by(BookParagraph.position))
    )
    assert [c.title for c in chapters] == ["The Arrival", "The Departure"]
    assert [p.position for p in paragraphs] == [0, 1, 2, 3, 4]
    assert [p.chapter_id for p in paragraphs] == [chapters[0].id] * 3 + [chapters[1].id] * 2
    assert paragraphs[0].text == english_paragraphs(3)[0]
    spans = paragraphs[0].sentence_spans
    assert spans and len(spans) % 2 == 0 and spans[-1] <= len(paragraphs[0].text)


async def test_indexing_marks_the_book_ready_once(db_session: AsyncSession) -> None:
    book_id = await stored_book(
        db_session, build_fb2(CHAPTERS), BookFormat.FB2, await owner_id(db_session)
    )
    service, _ = processing_for(db_session)
    await service.parse(book_id)

    await service.index(book_id)
    await service.index(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.status == BookStatus.READY


@pytest.mark.parametrize(
    ("content", "book_format", "code"),
    [
        (b"not a zip", BookFormat.EPUB, BookErrorCode.CORRUPTED_FILE),
        (b"<broken", BookFormat.FB2, BookErrorCode.CORRUPTED_FILE),
        (build_epub([("One", [])]), BookFormat.EPUB, BookErrorCode.EMPTY_BOOK),
        (
            build_fb2(
                [
                    (
                        "Глава",
                        ["Это был ясный холодный апрельский день и часы пробили тринадцать раз."]
                        * 6,
                    )
                ]
            ),
            BookFormat.FB2,
            BookErrorCode.NOT_ENGLISH,
        ),
        (
            zip_files(
                {"mimetype": b"application/epub+zip", "big.bin": b"0" * (50 * 1024 * 1024 + 1)}
            ),
            BookFormat.EPUB,
            BookErrorCode.TOO_LARGE,
        ),
    ],
)
async def test_a_book_that_cannot_be_parsed_fails_with_a_reason_and_no_content(
    db_session: AsyncSession, content: bytes, book_format: BookFormat, code: BookErrorCode
) -> None:
    book_id = await stored_book(db_session, content, book_format, await owner_id(db_session))
    service, scheduler = processing_for(db_session)

    await service.parse(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert (book.status, book.error_code) == (BookStatus.FAILED, code)
    assert await count(db_session, BookChapter) == 0
    assert scheduler.indexed == []
    assert await count(db_session, BookUpload) == 1


async def test_a_missing_upload_is_a_processing_failure(db_session: AsyncSession) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    await db_session.delete(await db_session.get_one(BookUpload, book_id))
    await db_session.flush()
    service, _ = processing_for(db_session)

    await service.parse(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.error_code == BookErrorCode.PROCESSING_FAILED


async def test_running_the_task_again_after_a_crash_does_not_duplicate_content(
    db_session: AsyncSession,
) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    service, _ = processing_for(db_session)
    book = await db_session.get_one(Book, book_id)
    book.status = BookStatus.PARSING
    await db_session.flush()
    await service.parse(book_id)
    book.status = BookStatus.UPLOADED
    db_session.add(BookUpload(book_id=book_id, content=build_epub(CHAPTERS)))
    await db_session.flush()

    await service.parse(book_id)

    assert await count(db_session, BookChapter) == 2
    assert await count(db_session, BookParagraph) == 5
    assert (await db_session.get_one(Book, book_id, populate_existing=True)).paragraph_count == 5


async def test_a_failed_book_can_be_processed_again(db_session: AsyncSession) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    book = await db_session.get_one(Book, book_id)
    book.status, book.error_code = BookStatus.FAILED, BookErrorCode.PROCESSING_FAILED
    await db_session.flush()
    service, _ = processing_for(db_session)

    await service.parse(book_id)

    assert (
        await db_session.get_one(Book, book_id, populate_existing=True)
    ).status == BookStatus.INDEXING


async def test_a_book_that_is_already_ready_is_left_alone(db_session: AsyncSession) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    service, scheduler = processing_for(db_session)
    await service.parse(book_id)
    await service.index(book_id)
    scheduler.indexed.clear()

    await service.parse(book_id)

    assert scheduler.indexed == []
    assert await count(db_session, BookParagraph) == 5
    assert (
        await db_session.get_one(Book, book_id, populate_existing=True)
    ).status == BookStatus.READY


async def test_a_deleted_book_is_ignored(db_session: AsyncSession) -> None:
    service, scheduler = processing_for(db_session)
    missing = uuid4()
    await service.parse(missing)
    await service.index(missing)
    await service.fail_unexpectedly(missing)

    assert scheduler.indexed == []


async def test_an_unexpected_failure_marks_the_book_failed(db_session: AsyncSession) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    service, _ = processing_for(db_session)

    await service.fail_unexpectedly(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert (book.status, book.error_code) == (BookStatus.FAILED, BookErrorCode.PROCESSING_FAILED)


async def test_a_late_duplicate_job_does_not_spoil_a_book_that_was_already_processed(
    db_session: AsyncSession,
) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    service, scheduler = processing_for(db_session)
    await service.parse(book_id)
    scheduler.indexed.clear()

    await service.parse(book_id)
    await service.fail_unexpectedly(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert (book.status, book.error_code) == (BookStatus.INDEXING, None)
    assert await count(db_session, BookParagraph) == 5
    assert scheduler.indexed == [book_id]


async def test_a_lost_index_job_is_requested_again_when_the_parse_job_is_repeated(
    db_session: AsyncSession,
) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    service, scheduler = processing_for(db_session)
    await service.parse(book_id)
    scheduler.indexed.clear()

    await service.parse(book_id)

    assert scheduler.indexed == [book_id]
    await service.index(book_id)
    scheduler.indexed.clear()
    await service.parse(book_id)
    assert scheduler.indexed == []


async def test_a_book_stuck_in_parsing_is_picked_up_by_a_repeated_job(
    db_session: AsyncSession,
) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    book = await db_session.get_one(Book, book_id)
    book.status = BookStatus.PARSING
    await db_session.flush()
    service, _ = processing_for(db_session)

    await service.parse(book_id)

    assert (
        await db_session.get_one(Book, book_id, populate_existing=True)
    ).status == BookStatus.INDEXING


async def test_a_book_without_chapters_stores_nothing(db_session: AsyncSession) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )

    await BookProcessingRepository(db_session).replace_content(book_id, ParsedBook(None, None, ()))

    assert await count(db_session, BookChapter) == 0


async def test_a_book_of_a_free_reader_becomes_ready_without_indexing(
    db_session: AsyncSession,
) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    service, scheduler = processing_for(db_session, owner_subscribed=False)

    await service.parse(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.status == BookStatus.READY
    assert scheduler.indexed == []


async def test_a_book_of_a_subscriber_is_handed_over_to_indexing(
    db_session: AsyncSession,
) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    service, scheduler = processing_for(db_session, owner_subscribed=True)

    await service.parse(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.status == BookStatus.INDEXING
    assert scheduler.indexed == [book_id]


async def test_a_free_book_left_in_indexing_by_a_crash_is_finished_without_indexing(
    db_session: AsyncSession,
) -> None:
    book_id = await stored_book(
        db_session, build_epub(CHAPTERS), BookFormat.EPUB, await owner_id(db_session)
    )
    service, scheduler = processing_for(db_session, owner_subscribed=True)
    await service.parse(book_id)
    scheduler.indexed.clear()
    free_service, free_scheduler = processing_for(db_session, owner_subscribed=False)

    await free_service.parse(book_id)

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    assert book.status == BookStatus.READY
    assert free_scheduler.indexed == []
    assert await count(db_session, BookChunk) == 0
