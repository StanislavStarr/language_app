from collections.abc import Callable

from app.modules.books.enums import BookErrorCode, BookFormat
from app.modules.books.parsers.chapter_limits import drop_boilerplate, limit_chapter_size
from app.modules.books.parsers.constants import MIN_BOOK_WORDS
from app.modules.books.parsers.epub import parse_epub
from app.modules.books.parsers.fb2 import parse_fb2
from app.modules.books.parsers.language import is_english
from app.modules.books.parsers.model import BookParseError, ParsedBook
from app.modules.books.parsers.txt import parse_txt

PARSERS: dict[BookFormat, Callable[[bytes], ParsedBook]] = {
    BookFormat.EPUB: parse_epub,
    BookFormat.FB2: parse_fb2,
    BookFormat.TXT: parse_txt,
}


def parse_book(content: bytes, book_format: BookFormat) -> ParsedBook:
    book = drop_boilerplate(PARSERS[book_format](content))
    if book.word_count < MIN_BOOK_WORDS:
        raise BookParseError(BookErrorCode.EMPTY_BOOK)
    if not is_english(book):
        raise BookParseError(BookErrorCode.NOT_ENGLISH)
    return limit_chapter_size(book)
