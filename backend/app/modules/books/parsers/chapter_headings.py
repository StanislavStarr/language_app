import re

from app.modules.books.parsers.constants import (
    FIRST_CHAPTER_TITLE,
    HEADING_WITH_SUBTITLE_LINES,
    MAX_HEADING_CHARS,
    MAX_SUBTITLE_CHARS,
    MIN_HEADED_CHAPTERS,
)
from app.modules.books.parsers.text_normalizer import normalize_text

NUMBER_WORDS = (
    "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|first|second|third|fourth|"
    "fifth|sixth|seventh|eighth|ninth|tenth|last|final"
)
ROMAN = r"(?=[MDCLXVI])M{0,4}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})"
KEYWORDS = "chapter|stave|book|part|volume|section|canto|act"
HEADING = re.compile(
    rf"^(?:{KEYWORDS})\s+(?:\d+|{NUMBER_WORDS}|{ROMAN})\b.*$",
    re.IGNORECASE,
)
EMBEDDED_HEADING = re.compile(
    rf"(?<=[.!?\"\u201d\u2019]\s)(?:{KEYWORDS})\s+(?:\d+|{NUMBER_WORDS}|{ROMAN})\b.*$",
    re.IGNORECASE | re.DOTALL,
)
ROMAN_ONLY = re.compile(rf"^{ROMAN}\.?$")


def is_heading_line(line: str) -> bool:
    if len(line) > MAX_HEADING_CHARS:
        return False
    if ROMAN_ONLY.match(line):
        return line.upper() == line
    return HEADING.match(line) is not None


def is_subtitle_line(line: str) -> bool:
    return 0 < len(line) <= MAX_SUBTITLE_CHARS and not line.endswith((".", "!", "?"))


def join_title(heading: str, subtitle: str) -> str:
    separator = " " if heading.endswith(".") else ". "
    return f"{heading}{separator}{subtitle}"


def heading_of(block: str) -> str | None:
    lines = [line.strip() for line in block.strip().splitlines() if line.strip()]
    if len(lines) == 1 and is_heading_line(lines[0]):
        return lines[0]
    if len(lines) == HEADING_WITH_SUBTITLE_LINES:
        first, second = lines
        if is_heading_line(first) and is_subtitle_line(second):
            return join_title(first, second)
    return None


def split_by_headings(blocks: list[str]) -> list[tuple[str, list[str]]]:
    chapters: list[tuple[str, list[str]]] = []
    title = FIRST_CHAPTER_TITLE
    current: list[str] = []
    index = 0
    while index < len(blocks):
        heading = heading_of(blocks[index])
        if heading is None:
            current.append(blocks[index])
        else:
            if current:
                chapters.append((title, current))
            title = normalize_text(heading)
            current = []
            following = blocks[index + 1].strip() if index + 1 < len(blocks) else ""
            if (
                "\n" not in following
                and is_subtitle_line(following)
                and not is_heading_line(following)
            ):
                index += 1
                title = join_title(title, normalize_text(following))
        index += 1
    if current:
        chapters.append((title, current))
    return chapters


def has_chapter_headings(sections: list[tuple[str, list[str]]]) -> bool:
    headed = [section for section in sections if section[0] != FIRST_CHAPTER_TITLE]
    return len(headed) >= MIN_HEADED_CHAPTERS


def clean_heading_text(text: str) -> str:
    found = EMBEDDED_HEADING.search(text)
    return normalize_text(text[found.start() :]) if found and found.start() > 0 else text
