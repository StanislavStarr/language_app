import asyncio
from pathlib import Path

import pytest
from app.integrations.nlp.spacy_analyzer import SpacyTextAnalyzer
from app.modules.books.enums import BookFormat
from app.modules.books.parsers.parse_book import parse_book
from app.modules.books.parsers.sentence_spans import with_sentence_spans

FIXTURES = Path(__file__).resolve().parents[3] / "fixtures" / "books"
FORMATS = {".epub": BookFormat.EPUB, ".fb2": BookFormat.FB2, ".txt": BookFormat.TXT}
BOOKS = sorted(path for path in FIXTURES.glob("*") if path.suffix in FORMATS)


@pytest.mark.skipif(not BOOKS, reason="no real books in tests/fixtures/books")
@pytest.mark.parametrize("path", BOOKS, ids=lambda path: path.name)
async def test_a_real_book_is_parsed_into_clean_chapters_with_sentence_spans(path: Path) -> None:
    content = await asyncio.to_thread(path.read_bytes)
    book = parse_book(content, FORMATS[path.suffix])

    assert book.title
    assert len(book.chapters) >= 2
    assert book.word_count > 1_000
    assert all(chapter.paragraphs for chapter in book.chapters)
    text = " ".join(p.text for c in book.chapters for p in c.paragraphs)
    assert "Project Gutenberg" not in text[:2_000]
    assert chr(0xA0) not in text
    assert "  " not in text
    spanned = await with_sentence_spans(book, SpacyTextAnalyzer())
    for paragraph in (p for c in spanned.chapters for p in c.paragraphs):
        bounds = paragraph.sentence_spans
        assert bounds
        assert all(
            0 <= a < b <= len(paragraph.text)
            for a, b in zip(bounds[::2], bounds[1::2], strict=True)
        )
