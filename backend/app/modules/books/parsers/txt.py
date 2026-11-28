import re

from charset_normalizer import from_bytes

from app.modules.books.enums import BookErrorCode
from app.modules.books.parsers.chapter_headings import has_chapter_headings, split_by_headings
from app.modules.books.parsers.constants import (
    MIN_BLOCKS_WITH_BLANK_LINES,
    PART_TITLE_PREFIX,
    TXT_CHUNK_WORDS,
)
from app.modules.books.parsers.model import (
    BookParseError,
    ParsedBook,
    ParsedChapter,
    ParsedParagraph,
)
from app.modules.books.parsers.text_normalizer import to_paragraphs

BLANK_LINES = re.compile(r"\n\s*\n")
START_MARKER = re.compile(r"^\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG.*$", re.MULTILINE)
END_MARKER = re.compile(r"^\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG.*$", re.MULTILINE)
GUTENBERG_TITLE = re.compile(r"^Title:[ \t]*(.+)$", re.MULTILINE)
GUTENBERG_AUTHOR = re.compile(r"^Author:[ \t]*(.+)$", re.MULTILINE)


def decode_text(content: bytes) -> str:
    try:
        return content.decode("utf-8-sig")
    except UnicodeDecodeError:
        detected = from_bytes(content).best()
        if detected is None:
            raise BookParseError(BookErrorCode.CORRUPTED_FILE) from None
        return str(detected)


def strip_gutenberg_frame(text: str) -> tuple[str, str | None, str | None]:
    start = START_MARKER.search(text)
    end = END_MARKER.search(text)
    header = text[: start.start()] if start else ""
    title = GUTENBERG_TITLE.search(header)
    author = GUTENBERG_AUTHOR.search(header)
    body = text[start.end() if start else 0 : end.start() if end else len(text)]
    return (
        body,
        title.group(1).strip() if title else None,
        author.group(1).strip() if author else None,
    )


def chunk_by_words(paragraphs: list[ParsedParagraph]) -> list[ParsedChapter]:
    chapters: list[ParsedChapter] = []
    current: list[ParsedParagraph] = []
    words = 0
    for paragraph in paragraphs:
        current.append(paragraph)
        words += len(paragraph.text.split())
        if words >= TXT_CHUNK_WORDS:
            chapters.append(
                ParsedChapter(f"{PART_TITLE_PREFIX} {len(chapters) + 1}", tuple(current))
            )
            current, words = [], 0
    if current:
        chapters.append(ParsedChapter(f"{PART_TITLE_PREFIX} {len(chapters) + 1}", tuple(current)))
    return chapters


def parse_txt(content: bytes) -> ParsedBook:
    text = decode_text(content).replace("\r\n", "\n").replace("\r", "\n")
    body, title, author = strip_gutenberg_frame(text)
    blocks = [block for block in BLANK_LINES.split(body) if block.strip()]
    if len(blocks) < MIN_BLOCKS_WITH_BLANK_LINES:
        blocks = [line for line in body.split("\n") if line.strip()]
    sections = split_by_headings(blocks)
    if not has_chapter_headings(sections):
        everything = to_paragraphs(blocks)
        return ParsedBook(title, author, tuple(chunk_by_words(everything)))
    chapters = tuple(
        ParsedChapter(chapter_title, tuple(paragraphs))
        for chapter_title, texts in sections
        if (paragraphs := to_paragraphs(texts))
    )
    return ParsedBook(title, author, chapters)
