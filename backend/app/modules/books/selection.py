from collections.abc import Sequence
from dataclasses import dataclass

from app.modules.books.constants import MAX_SELECTION_CHARS
from app.modules.books.exceptions import InvalidSpanError, PhraseCrossesSentenceError


@dataclass(frozen=True, slots=True)
class SpanSelection:
    text: str
    sentence: str
    start_in_sentence: int


def sentence_bounds(spans: Sequence[int], text_length: int) -> list[tuple[int, int]]:
    pairs = list(zip(spans[::2], spans[1::2], strict=False))
    return pairs or [(0, text_length)]


def trimmed_bounds(text: str, start: int, end: int) -> tuple[int, int]:
    selected = text[start:end]
    start += len(selected) - len(selected.lstrip())
    end -= len(selected) - len(selected.rstrip())
    return start, end


def clip_context(sentence: str, start: int, end: int, limit: int) -> tuple[str, int]:
    if len(sentence) <= limit:
        return sentence, start
    left = max(0, min(start - (limit - (end - start)) // 2, len(sentence) - limit))
    right = left + limit
    if left > 0 and sentence[left - 1] != " ":
        space = sentence.find(" ", left, start)
        left = space + 1 if space != -1 else start
    if right < len(sentence) and sentence[right] != " ":
        space = sentence.rfind(" ", end, right)
        right = space if space != -1 else min(len(sentence), max(end, right))
    return sentence[left:right], start - left


def overlapping_sentence(bounds: list[tuple[int, int]], start: int, end: int) -> tuple[int, int]:
    overlapping = [(s, e) for s, e in bounds if s < end and e > start]
    if len(overlapping) > 1:
        raise PhraseCrossesSentenceError
    if overlapping:
        return overlapping[0]
    before = [bound for bound in bounds if bound[0] <= start]
    return before[-1] if before else bounds[0]


def select_span(  # noqa: PLR0913
    paragraph: str,
    spans: Sequence[int],
    char_start: int,
    char_end: int,
    context_limit: int,
    *,
    max_words: int | None = None,
) -> SpanSelection:
    if not 0 <= char_start < char_end <= len(paragraph):
        raise InvalidSpanError
    start, end = trimmed_bounds(paragraph, char_start, char_end)
    selected = paragraph[start:end]
    if (
        not selected
        or len(selected) > MAX_SELECTION_CHARS
        or (max_words is not None and len(selected.split()) > max_words)
    ):
        raise InvalidSpanError
    bounds = sentence_bounds(spans, len(paragraph))
    sentence_start, sentence_end = overlapping_sentence(bounds, start, end)
    sentence, offset = clip_context(
        paragraph[sentence_start:sentence_end],
        max(0, start - sentence_start),
        min(end, sentence_end) - sentence_start,
        context_limit,
    )
    return SpanSelection(selected, sentence, offset)
