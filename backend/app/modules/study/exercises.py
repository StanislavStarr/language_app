import re
from collections.abc import Collection, Sequence
from dataclasses import dataclass
from hashlib import sha256
from uuid import UUID

from app.modules.study.constants import GAP_PLACEHOLDER, MAX_GAP_SENTENCE_WORDS

TYPOGRAPHIC_APOSTROPHE = chr(0x2019)
APOSTROPHE_CLASS = f"['{TYPOGRAPHIC_APOSTROPHE}]"


@dataclass(frozen=True, slots=True)
class GapSentence:
    text: str
    answer: str


def _form_pattern(form: str) -> str:
    escaped = (re.escape(part) for part in re.split(APOSTROPHE_CLASS, form))
    return APOSTROPHE_CLASS.join(escaped)


def make_gap_sentence(sentence: str, forms: Collection[str]) -> GapSentence | None:
    usable = sorted({form for form in forms if form}, key=len, reverse=True)
    if not usable:
        return None
    alternatives = "|".join(_form_pattern(form) for form in usable)
    pattern = re.compile(rf"(?<!\w)(?:{alternatives})(?!\w)", re.IGNORECASE)
    found = pattern.search(sentence)
    if found is None:
        return None
    return GapSentence(text=pattern.sub(GAP_PLACEHOLDER, sentence), answer=found.group(0))


def pick_gap_sentence(
    book_sentence: str | None, example: str | None, forms: Collection[str]
) -> GapSentence | None:
    if book_sentence is not None and len(book_sentence.split()) <= MAX_GAP_SENTENCE_WORDS:
        from_book = make_gap_sentence(book_sentence, forms)
        if from_book is not None:
            return from_book
    if example is None:
        return None
    return make_gap_sentence(example, forms)


def matching_order(session_id: UUID, item_ids: Sequence[UUID]) -> list[UUID]:
    return sorted(
        item_ids, key=lambda item_id: sha256(f"{session_id}:{item_id}".encode()).hexdigest()
    )
