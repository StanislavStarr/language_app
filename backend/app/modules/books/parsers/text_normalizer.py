import re
import unicodedata
from collections.abc import Iterable

from app.modules.books.parsers.constants import MAX_PARAGRAPH_CHARS
from app.modules.books.parsers.model import ParsedParagraph

SPACE_LIKE = dict.fromkeys((160, 8194, 8195, 8199, 8201, 8239), " ")
INVISIBLE = dict.fromkeys((173, 8203, 8204, 8205, 8288, 65279))
PAGE_NUMBER = re.compile(
    r"^(?:page\s*)?\[?\d{1,4}\]?$|^[-\u2013\u2014]\s*\d{1,4}\s*[-\u2013\u2014]$", re.IGNORECASE
)
SENTENCE_END = re.compile(r"[.!?][\"')\]]*\s")


def normalize_text(raw: str) -> str:
    text = unicodedata.normalize("NFC", raw).translate(SPACE_LIKE).translate(INVISIBLE)
    return " ".join(text.split())


def is_page_number(text: str) -> bool:
    return PAGE_NUMBER.match(text) is not None


def split_long(text: str, limit: int = MAX_PARAGRAPH_CHARS) -> list[str]:
    parts: list[str] = []
    start = 0
    while len(text) - start > limit:
        window = text[start : start + limit]
        cuts = [match.end() for match in SENTENCE_END.finditer(window)]
        cut = cuts[-1] if cuts else window.rfind(" ") + 1
        if cut <= 0:
            cut = limit
        piece = text[start : start + cut].strip()
        if piece:
            parts.append(piece)
        start += cut
        while start < len(text) and text[start] == " ":
            start += 1
    tail = text[start:].strip()
    if tail:
        parts.append(tail)
    return parts


def to_paragraphs(raw_texts: Iterable[str]) -> list[ParsedParagraph]:
    paragraphs: list[ParsedParagraph] = []
    for raw in raw_texts:
        text = normalize_text(raw)
        if not text or is_page_number(text):
            continue
        paragraphs.extend(ParsedParagraph(part) for part in split_long(text))
    return paragraphs
