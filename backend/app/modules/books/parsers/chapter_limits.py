from dataclasses import replace

from app.modules.books.parsers.constants import (
    MAX_FRONT_MATTER_PARAGRAPHS,
    MAX_PARAGRAPHS_PER_CHAPTER,
)
from app.modules.books.parsers.gutenberg_frame import is_front_matter_title
from app.modules.books.parsers.model import ParsedBook, ParsedChapter


def comparable(title: str | None) -> str:
    return "".join(character for character in (title or "").lower() if character.isalnum())


def is_boilerplate_chapter(chapter: ParsedChapter, book_title: str | None) -> bool:
    if len(chapter.paragraphs) > MAX_FRONT_MATTER_PARAGRAPHS:
        return False
    return is_front_matter_title(chapter.title) or (
        bool(book_title) and comparable(chapter.title) == comparable(book_title)
    )


def drop_boilerplate(book: ParsedBook) -> ParsedBook:
    kept = tuple(c for c in book.chapters if not is_boilerplate_chapter(c, book.title))
    return replace(book, chapters=kept or book.chapters)


def split_oversized(chapter: ParsedChapter) -> list[ParsedChapter]:
    size = MAX_PARAGRAPHS_PER_CHAPTER
    if len(chapter.paragraphs) <= size:
        return [chapter]
    pieces = [
        chapter.paragraphs[start : start + size]
        for start in range(0, len(chapter.paragraphs), size)
    ]
    return [
        ParsedChapter(f"{chapter.title} (part {number})", piece)
        for number, piece in enumerate(pieces, start=1)
    ]


def limit_chapter_size(book: ParsedBook) -> ParsedBook:
    chapters = tuple(part for chapter in book.chapters for part in split_oversized(chapter))
    return replace(book, chapters=chapters)
