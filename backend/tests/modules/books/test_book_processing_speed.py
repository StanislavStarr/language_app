import time

from app.integrations.nlp.spacy_analyzer import SpacyTextAnalyzer
from app.modules.books.enums import BookFormat, BookStatus
from app.modules.books.models import Book, BookParagraph
from app.modules.books.processing import BookProcessing, ProcessingCollaborators
from app.modules.books.processing_repository import BookProcessingRepository
from app.modules.events.recorder import EventRecorder
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_user
from tests.fakes.scheduler import RecordingBookScheduler
from tests.modules.books.parsers.book_builders import build_epub, english_paragraphs
from tests.modules.books.processing_setup import FixedSubscription, stored_book

CHAPTERS = 40
PARAGRAPHS_PER_CHAPTER = 100
MAX_SECONDS = 60


async def test_a_book_of_about_one_hundred_thousand_words_is_processed_in_under_a_minute(
    db_session: AsyncSession,
) -> None:
    content = build_epub(
        [
            (f"Chapter {number}", english_paragraphs(PARAGRAPHS_PER_CHAPTER, offset=number))
            for number in range(CHAPTERS)
        ]
    )
    owner = (await create_user(db_session)).id
    book_id = await stored_book(db_session, content, BookFormat.EPUB, owner)
    analyzer = SpacyTextAnalyzer()
    await analyzer.split_sentences("Warm up the model.")
    service = BookProcessing(
        db_session,
        BookProcessingRepository(db_session),
        analyzer,
        ProcessingCollaborators(
            RecordingBookScheduler(), EventRecorder(db_session), owners=FixedSubscription(True)
        ),
    )

    started = time.monotonic()
    await service.parse(book_id)
    elapsed = time.monotonic() - started

    book = await db_session.get_one(Book, book_id, populate_existing=True)
    paragraphs = await db_session.scalar(select(func.count()).select_from(BookParagraph))
    assert book.status == BookStatus.INDEXING
    assert book.word_count > 90_000
    assert paragraphs == CHAPTERS * PARAGRAPHS_PER_CHAPTER
    assert elapsed < MAX_SECONDS
