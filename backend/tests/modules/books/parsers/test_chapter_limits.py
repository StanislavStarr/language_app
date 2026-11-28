import pytest
from app.modules.books.enums import BookFormat
from app.modules.books.parsers.chapter_limits import (
    drop_boilerplate,
    limit_chapter_size,
    split_oversized,
)
from app.modules.books.parsers.constants import (
    MAX_FRONT_MATTER_PARAGRAPHS,
    MAX_PARAGRAPHS_PER_CHAPTER,
)
from app.modules.books.parsers.model import ParsedBook, ParsedChapter, ParsedParagraph
from app.modules.books.parsers.parse_book import parse_book
from tests.modules.books.parsers.book_builders import build_epub, english_paragraphs, xhtml


def chapter(title: str, count: int) -> ParsedChapter:
    return ParsedChapter(title, tuple(ParsedParagraph(f"Paragraph {n}.") for n in range(count)))


def titles(book: ParsedBook) -> list[str]:
    return [item.title for item in book.chapters]


def test_a_title_page_and_front_matter_stubs_are_dropped_when_the_book_has_chapters() -> None:
    book = ParsedBook(
        "A Test Book",
        None,
        (chapter("A TEST BOOK.", 2), chapter("Contents", 6), chapter("CHAPTER I", 50)),
    )

    assert titles(drop_boilerplate(book)) == ["CHAPTER I"]


def test_a_large_section_called_illustrations_is_real_text_and_stays() -> None:
    big = MAX_FRONT_MATTER_PARAGRAPHS + 1

    book = drop_boilerplate(ParsedBook("T", None, (chapter("Illustrations", big), chapter("I", 3))))

    assert titles(book) == ["Illustrations", "I"]


def test_a_one_chapter_book_titled_like_the_book_keeps_its_text() -> None:
    book = ParsedBook("The Gift", None, (chapter("The Gift", 5),))

    assert titles(drop_boilerplate(book)) == ["The Gift"]


def test_a_short_story_in_one_document_is_not_lost_through_the_parser() -> None:
    document = xhtml("x", english_paragraphs(6), heading="The Short Story")
    content = build_epub(
        [("x", [])],
        toc="none",
        metadata=("The Short Story", "Someone"),
        documents={"chapter1.xhtml": document},
    )

    book = parse_book(content, BookFormat.EPUB)

    assert book.paragraph_count == 6
    assert titles(book) == ["The Short Story"]


def test_an_oversized_chapter_is_cut_into_numbered_parts_without_losing_paragraphs() -> None:
    size = MAX_PARAGRAPHS_PER_CHAPTER
    big = chapter("Long", size * 2 + 5)

    parts = split_oversized(big)

    assert [p.title for p in parts] == ["Long (part 1)", "Long (part 2)", "Long (part 3)"]
    assert [len(p.paragraphs) for p in parts] == [size, size, 5]
    assert tuple(par for part in parts for par in part.paragraphs) == big.paragraphs


def test_normal_chapters_are_left_alone() -> None:
    book = ParsedBook("T", None, (chapter("I", 3), chapter("II", MAX_PARAGRAPHS_PER_CHAPTER)))

    assert titles(limit_chapter_size(book)) == ["I", "II"]


@pytest.mark.parametrize("count", [1, 399, 400])
def test_the_limit_is_inclusive(count: int) -> None:
    assert len(split_oversized(chapter("X", count))) == 1
