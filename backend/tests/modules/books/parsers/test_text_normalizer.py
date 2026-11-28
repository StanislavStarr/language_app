import time

import pytest
from app.modules.books.parsers.text_normalizer import (
    is_page_number,
    normalize_text,
    split_long,
    to_paragraphs,
)


def test_whitespace_and_invisible_characters_are_cleaned() -> None:
    nbsp, thin, soft_hyphen, zero_width, bom = (
        chr(code) for code in (0xA0, 0x2009, 0xAD, 0x200B, 0xFEFF)
    )
    raw = f"  a{nbsp}b{thin}c{soft_hyphen} d{zero_width}e \n\t f{bom} "

    assert normalize_text(raw) == "a b c de f"


def test_composed_and_decomposed_accents_become_identical() -> None:
    assert normalize_text("café") == normalize_text("café")


@pytest.mark.parametrize("text", ["12", "Page 7", "[45]", "- 13 -", "— 9 —"])
def test_page_numbers_are_recognised(text: str) -> None:
    assert is_page_number(text) is True


@pytest.mark.parametrize("text", ["Chapter 12", "12 monkeys", "I"])
def test_ordinary_text_is_not_a_page_number(text: str) -> None:
    assert is_page_number(text) is False


def test_a_long_text_is_cut_at_sentence_ends() -> None:
    text = "First sentence here. Second sentence follows. Third one ends it."

    parts = split_long(text, limit=30)

    assert parts == ["First sentence here.", "Second sentence follows.", "Third one ends it."]


def test_a_text_without_sentence_ends_is_cut_at_spaces_or_hard() -> None:
    assert split_long("aaaa bbbb cccc dddd", limit=10) == ["aaaa bbbb", "cccc dddd"]
    assert split_long("x" * 25, limit=10) == ["x" * 10, "x" * 10, "x" * 5]


def test_empty_and_noise_paragraphs_are_dropped() -> None:
    paragraphs = to_paragraphs(["  ", "42", "Real  text.", chr(0xA0)])

    assert [p.text for p in paragraphs] == ["Real text."]


def test_splitting_a_huge_unbroken_text_stays_fast_and_lossless() -> None:
    text = ("word " * 2_000_000).strip()

    started = time.monotonic()
    parts = split_long(text)

    assert time.monotonic() - started < 2
    assert all(len(part) <= 5_000 for part in parts)
    assert " ".join(parts).split() == text.split()
