import pytest
from app.modules.books.constants import MAX_SELECTION_CHARS
from app.modules.books.exceptions import InvalidSpanError, PhraseCrossesSentenceError
from app.modules.books.selection import clip_context, select_span

TEXT = "She went home. The old man looked forward to the summer, and he smiled. Nobody noticed."
SPANS = [0, 14, 15, 71, 72, 87]
LIMIT = 500


def span_of(fragment: str, occurrence: int = 0) -> tuple[int, int]:
    start = -1
    for _ in range(occurrence + 1):
        start = TEXT.index(fragment, start + 1)
    return start, start + len(fragment)


def test_a_word_in_the_middle_of_a_long_sentence_returns_that_sentence_and_the_offset() -> None:
    start, end = span_of("summer")

    selection = select_span(TEXT, SPANS, start, end, LIMIT)

    assert selection.text == "summer"
    assert selection.sentence == "The old man looked forward to the summer, and he smiled."
    assert selection.sentence[selection.start_in_sentence :].startswith("summer")


def test_a_phrase_inside_one_sentence_is_accepted() -> None:
    start, end = span_of("looked forward to")

    selection = select_span(TEXT, SPANS, start, end, LIMIT)

    assert selection.text == "looked forward to"
    assert selection.sentence.startswith("The old man")


def test_a_phrase_across_a_sentence_boundary_is_refused() -> None:
    start, end = span_of("home. The old")

    with pytest.raises(PhraseCrossesSentenceError):
        select_span(TEXT, SPANS, start, end, LIMIT)


def test_surrounding_spaces_in_the_selection_are_ignored() -> None:
    start, end = span_of(" went ")

    selection = select_span(TEXT, SPANS, start, end, LIMIT)

    assert selection.text == "went"
    assert selection.sentence == "She went home."
    assert selection.sentence[selection.start_in_sentence :].startswith("went")


@pytest.mark.parametrize(
    ("start", "end"),
    [(-1, 3), (0, 0), (5, 3), (10, len(TEXT) + 1), (len(TEXT), len(TEXT) + 1)],
)
def test_a_span_outside_the_paragraph_is_invalid(start: int, end: int) -> None:
    with pytest.raises(InvalidSpanError):
        select_span(TEXT, SPANS, start, end, LIMIT)


def test_blank_and_oversized_selections_are_invalid() -> None:
    blank = TEXT.index("home.") - 1
    with pytest.raises(InvalidSpanError):
        select_span(TEXT, SPANS, blank, blank + 1, LIMIT)
    long_text = "word " * 30
    with pytest.raises(InvalidSpanError):
        select_span(long_text, [0, len(long_text)], 0, MAX_SELECTION_CHARS + 1, LIMIT)
    with pytest.raises(InvalidSpanError):
        select_span("one two three", [], 0, 13, LIMIT, max_words=2)


def test_the_word_limit_is_optional_and_the_character_limit_is_hundred() -> None:
    sentence = "She went home and then the old man looked forward to the summer."

    selection = select_span(sentence, [], 0, len(sentence), LIMIT)

    assert selection.text == sentence
    assert MAX_SELECTION_CHARS == 100
    assert len(select_span(sentence, [], 0, 3, LIMIT, max_words=2).text) == 3


def test_a_paragraph_without_sentence_spans_is_one_sentence() -> None:
    selection = select_span("Just some words here", [], 5, 9, LIMIT)

    assert (selection.text, selection.sentence) == ("some", "Just some words here")


def test_a_very_long_sentence_is_clipped_around_the_selection() -> None:
    sentence = " ".join(f"word{n}" for n in range(300))
    start = sentence.index("word150")

    selection = select_span(sentence, [0, len(sentence)], start, start + 7, 100)

    assert len(selection.sentence) <= 100
    assert selection.sentence[selection.start_in_sentence :].startswith("word150")
    assert not selection.sentence.startswith(" ") and not selection.sentence.endswith(" ")


def test_clipping_leaves_short_sentences_untouched() -> None:
    assert clip_context("Short one.", 2, 7, 100) == ("Short one.", 2)


def test_a_selection_that_starts_in_a_gap_belongs_to_the_sentence_it_overlaps() -> None:
    text = "First one.  \u2014Second one here."
    second = text.index("Second")
    spans = [0, 10, second, len(text)]

    selection = select_span(text, spans, second - 1, second + 6, LIMIT)

    assert selection.sentence == "Second one here."
    assert selection.start_in_sentence == 0


def test_a_selection_in_a_gap_in_the_middle_never_gets_a_negative_offset() -> None:
    text = "First one. \u201cSecond one here.\u201d"
    second = text.index("Second")
    spans = [0, 10, second, len(text) - 1]

    selection = select_span(text, spans, second - 1, second + 6, LIMIT)

    assert selection.start_in_sentence == 0
    assert selection.sentence == "Second one here."


def test_a_selection_before_the_first_sentence_uses_the_first_one() -> None:
    selection = select_span("  Hello there.", [2, 14], 0, 7, LIMIT)

    assert selection.start_in_sentence >= 0
    assert "Hello" in selection.sentence


def test_clipping_keeps_the_whole_selection_even_without_spaces_near_the_edges() -> None:
    sentence = "x" * 120 + " target " + "y" * 120
    start = sentence.index("target")

    clipped, offset = clip_context(sentence, start, start + 6, 60)

    assert clipped[offset : offset + 6] == "target"
    assert len(clipped) <= 60


def test_clipping_never_drops_the_selected_word_at_the_end_of_a_long_sentence() -> None:
    sentence = " ".join(f"w{n}" for n in range(200)) + " finale"
    start = sentence.index("finale")

    clipped, offset = clip_context(sentence, start, start + 6, 50)

    assert clipped.endswith("finale")
    assert clipped[offset:] == "finale"
