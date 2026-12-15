from collections.abc import Callable
from dataclasses import replace

from app.modules.books.enums import BookErrorCode, BookFormat
from app.modules.books.parsers.chapter_limits import drop_boilerplate, limit_chapter_size
from app.modules.books.parsers.constants import MIN_BOOK_WORDS
from app.modules.books.parsers.cover_image import make_cover
from app.modules.books.parsers.epub import epub_cover, parse_epub
from app.modules.books.parsers.fb2 import fb2_cover, parse_fb2
from app.modules.books.parsers.language import is_english
from app.modules.books.parsers.model import BookParseError, ParsedBook
from app.modules.books.parsers.txt import parse_txt

PARSERS: dict[BookFormat, Callable[[bytes], ParsedBook]] = {
    BookFormat.EPUB: parse_epub,
    BookFormat.FB2: parse_fb2,
    BookFormat.TXT: parse_txt,
}


COVER_READERS: dict[BookFormat, Callable[[bytes], bytes | None]] = {
    BookFormat.EPUB: epub_cover,
    BookFormat.FB2: fb2_cover,
    BookFormat.TXT: lambda _content: None,
}


def extract_cover(content: bytes, book_format: BookFormat) -> bytes | None:
    try:
        return make_cover(COVER_READERS[book_format](content))
    except BookParseError:
        return None


def parse_book(content: bytes, book_format: BookFormat) -> ParsedBook:
    book = drop_boilerplate(PARSERS[book_format](content))
    if book.word_count < MIN_BOOK_WORDS:
        raise BookParseError(BookErrorCode.EMPTY_BOOK)
    if not is_english(book):
        raise BookParseError(BookErrorCode.NOT_ENGLISH)
    return replace(limit_chapter_size(book), cover=make_cover(book.cover))
