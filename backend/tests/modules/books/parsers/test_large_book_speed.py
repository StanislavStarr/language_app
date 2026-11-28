import time

from app.integrations.nlp.spacy_analyzer import SpacyTextAnalyzer
from app.modules.books.enums import BookFormat
from app.modules.books.parsers.parse_book import parse_book
from app.modules.books.parsers.sentence_spans import with_sentence_spans
from tests.modules.books.parsers.book_builders import build_epub, english_paragraphs

CHAPTERS = 40
PARAGRAPHS_PER_CHAPTER = 100
MAX_SECONDS = 30


async def test_a_book_of_about_one_hundred_thousand_words_is_processed_quickly() -> None:
    chapters = [
        (f"Chapter {number}", english_paragraphs(PARAGRAPHS_PER_CHAPTER, offset=number))
        for number in range(CHAPTERS)
    ]
    content = build_epub(chapters)
    analyzer = SpacyTextAnalyzer()
    await analyzer.split_sentences("Warm up the model.")

    started = time.monotonic()
    book = parse_book(content, BookFormat.EPUB)
    spanned = await with_sentence_spans(book, analyzer)
    elapsed = time.monotonic() - started

    assert book.word_count > 90_000
    assert spanned.paragraph_count == CHAPTERS * PARAGRAPHS_PER_CHAPTER
    assert elapsed < MAX_SECONDS
