import pytest
from app.modules.books.enums import BookErrorCode, BookFormat
from app.modules.books.parsers.language import is_english, stop_word_share
from app.modules.books.parsers.model import (
    BookParseError,
    ParsedBook,
    ParsedChapter,
    ParsedParagraph,
)
from app.modules.books.parsers.parse_book import parse_book
from tests.modules.books.parsers.book_builders import build_epub, build_fb2, english_paragraphs

CHAPTERS = [("One", english_paragraphs(4)), ("Two", english_paragraphs(4, offset=3))]
RUSSIAN = [
    "Это был ясный холодный апрельский день, и часы пробили тринадцать раз.",
    "Она никогда не видела ничего подобного за всю свою жизнь и не знала, что делать.",
] * 4


def code_of(content: bytes, book_format: BookFormat) -> BookErrorCode:
    with pytest.raises(BookParseError) as caught:
        parse_book(content, book_format)
    return caught.value.code


@pytest.mark.parametrize(
    ("content", "book_format"),
    [
        (build_epub(CHAPTERS), BookFormat.EPUB),
        (build_fb2(CHAPTERS), BookFormat.FB2),
        ("\n\n".join(english_paragraphs(8)).encode(), BookFormat.TXT),
    ],
)
def test_every_format_yields_an_english_book_with_counts(
    content: bytes, book_format: BookFormat
) -> None:
    book = parse_book(content, book_format)

    assert book.paragraph_count == 8
    assert book.word_count > 100
    assert book.chapters


@pytest.mark.parametrize(
    ("content", "book_format"),
    [
        (build_epub([("One", RUSSIAN)]), BookFormat.EPUB),
        (build_fb2([("Глава", RUSSIAN)]), BookFormat.FB2),
        ("\n\n".join(RUSSIAN).encode("cp1251"), BookFormat.TXT),
        ("\n\n".join(RUSSIAN).encode(), BookFormat.TXT),
    ],
)
def test_a_book_in_another_language_is_refused(content: bytes, book_format: BookFormat) -> None:
    assert code_of(content, book_format) == BookErrorCode.NOT_ENGLISH


@pytest.mark.parametrize(
    ("content", "book_format"),
    [
        (build_epub([("One", [])]), BookFormat.EPUB),
        (build_epub([("One", ["Too short to be a book."])]), BookFormat.EPUB),
        (build_fb2([("One", [])]), BookFormat.FB2),
        (b"CHAPTER I\n\nHi.\n", BookFormat.TXT),
    ],
)
def test_a_book_without_enough_text_is_empty(content: bytes, book_format: BookFormat) -> None:
    assert code_of(content, book_format) == BookErrorCode.EMPTY_BOOK


def test_parsing_errors_keep_their_codes() -> None:
    assert code_of(b"not a zip", BookFormat.EPUB) == BookErrorCode.CORRUPTED_FILE
    assert code_of(b"<broken", BookFormat.FB2) == BookErrorCode.CORRUPTED_FILE


def test_the_language_check_uses_the_share_of_common_english_words() -> None:
    english = " ".join(english_paragraphs(3))

    assert stop_word_share(english) > 0.35
    assert stop_word_share("Это совсем другой язык") == 0.0
    assert stop_word_share("") == 0.0


def test_a_book_with_no_text_is_not_english() -> None:
    book = ParsedBook(None, None, (ParsedChapter("x", (ParsedParagraph("12345 67890"),)),))

    assert is_english(book) is False


def test_foreign_script_with_a_few_english_words_is_still_not_english() -> None:
    mixed = RUSSIAN + ["The and of to in is that it was for on are with as"] * 2
    book = ParsedBook(None, None, (ParsedChapter("x", tuple(ParsedParagraph(t) for t in mixed)),))

    assert is_english(book) is False
