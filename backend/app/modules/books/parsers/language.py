import re

from app.modules.books.parsers.constants import LANGUAGE_SAMPLE_WORDS, MIN_STOP_WORD_SHARE
from app.modules.books.parsers.model import ParsedBook

STOP_WORDS_TEXT = """
a about after all also an and any are as at be been but by can could did do for from had has have
he her him his how i if in into is it its just me more my no not of on one only or our out over she
so some than that the their them then there these they this to up us was we were what when which
who will with would you your
"""
STOP_WORDS = frozenset(STOP_WORDS_TEXT.split())
WORD = re.compile(r"[^\W\d_]+(?:['\u2019][^\W\d_]+)?")


def stop_word_share(text: str) -> float:
    words = [
        word.replace("\u2019", "'") for word in WORD.findall(text.lower())[:LANGUAGE_SAMPLE_WORDS]
    ]
    if not words:
        return 0.0
    return sum(word in STOP_WORDS for word in words) / len(words)


def is_english(book: ParsedBook) -> bool:
    sample = " ".join(
        paragraph.text for chapter in book.chapters for paragraph in chapter.paragraphs
    )
    return stop_word_share(sample[: LANGUAGE_SAMPLE_WORDS * 8]) >= MIN_STOP_WORD_SHARE
