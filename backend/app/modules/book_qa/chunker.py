from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from itertools import groupby

from app.modules.book_qa.constants import MAX_CHUNK_TOKENS, TOKENS_PER_WORD

PARAGRAPH_SEPARATOR = "\n\n"


@dataclass(frozen=True, slots=True)
class SourceParagraph:
    chapter_id: int
    position: int
    text: str


@dataclass(frozen=True, slots=True)
class Chunk:
    chapter_id: int
    start_position: int
    end_position: int
    text: str


def estimate_tokens(text: str) -> int:
    return round(len(text.split()) * TOKENS_PER_WORD)


def chunk_tokens(chunk_text: str) -> int:
    return sum(estimate_tokens(paragraph) for paragraph in chunk_text.split(PARAGRAPH_SEPARATOR))


def chunk_book(paragraphs: Iterable[SourceParagraph]) -> list[Chunk]:
    ordered = sorted(paragraphs, key=lambda paragraph: paragraph.position)
    chunks: list[Chunk] = []
    for _, chapter in groupby(ordered, key=lambda paragraph: paragraph.chapter_id):
        chunks.extend(chunk_chapter(list(chapter)))
    return chunks


def chunk_chapter(paragraphs: Sequence[SourceParagraph]) -> list[Chunk]:
    chunks: list[Chunk] = []
    current: list[SourceParagraph] = []
    tokens = 0
    fresh = 0
    for paragraph in paragraphs:
        size = estimate_tokens(paragraph.text)
        if current and tokens + size > MAX_CHUNK_TOKENS:
            chunks.append(build_chunk(current))
            overlap = current[-1]
            current, tokens = _overlap_for(overlap, size)
            fresh = 0
        current.append(paragraph)
        tokens += size
        fresh += 1
    if fresh:
        chunks.append(build_chunk(current))
    return chunks


def _overlap_for(last: SourceParagraph, next_size: int) -> tuple[list[SourceParagraph], int]:
    size = estimate_tokens(last.text)
    if size + next_size > MAX_CHUNK_TOKENS:
        return [], 0
    return [last], size


def build_chunk(paragraphs: Sequence[SourceParagraph]) -> Chunk:
    return Chunk(
        chapter_id=paragraphs[0].chapter_id,
        start_position=paragraphs[0].position,
        end_position=paragraphs[-1].position,
        text=PARAGRAPH_SEPARATOR.join(paragraph.text for paragraph in paragraphs),
    )
