from uuid import UUID

from app.modules.study.exercises import (
    GapSentence,
    make_gap_sentence,
    matching_order,
    pick_gap_sentence,
)

SESSION = UUID("00000000-0000-0000-0000-0000000000aa")
ITEMS = [UUID(int=number) for number in range(1, 9)]


def test_a_gap_replaces_the_word_form_found_in_the_sentence() -> None:
    assert make_gap_sentence("She went home early.", ["go", "went", "gone"]) == GapSentence(
        "She _____ home early.", "went"
    )


def test_the_gap_keeps_the_case_of_the_original_answer() -> None:
    assert make_gap_sentence("Went home, she said.", ["went"]) == GapSentence(
        "_____ home, she said.", "Went"
    )


def test_a_form_inside_another_word_is_not_a_match() -> None:
    assert make_gap_sentence("The bankers met a robber.", ["bank", "rob"]) is None


def test_the_longest_form_wins() -> None:
    assert make_gap_sentence("They are going home.", ["go", "going"]) == GapSentence(
        "They are _____ home.", "going"
    )


def test_a_typographic_apostrophe_matches_a_straight_one() -> None:
    typographic = chr(0x2019)

    assert make_gap_sentence(f"I don{typographic}t know.", ["don't"]) == GapSentence(
        "I _____ know.", f"don{typographic}t"
    )


def test_regex_characters_in_a_form_are_taken_literally() -> None:
    assert make_gap_sentence("A cc program.", ["c+"]) is None
    assert make_gap_sentence("An a.b word.", ["a.b"]) == GapSentence("An _____ word.", "a.b")


def test_there_is_no_gap_without_forms() -> None:
    assert make_gap_sentence("Some sentence.", []) is None


def test_the_book_sentence_is_preferred_over_the_example() -> None:
    result = pick_gap_sentence("He went away.", "She went to school.", ["went"])

    assert result == GapSentence("He _____ away.", "went")


def test_a_long_book_sentence_falls_back_to_the_example() -> None:
    long_sentence = " ".join(["word"] * 25) + " went"

    result = pick_gap_sentence(long_sentence, "She went to school.", ["went"])

    assert result == GapSentence("She _____ to school.", "went")


def test_a_book_sentence_of_exactly_25_words_is_still_used() -> None:
    sentence = " ".join(["word"] * 24) + " went"

    result = pick_gap_sentence(sentence, "She went to school.", ["went"])

    assert result is not None
    assert result.answer == "went"
    assert result.text.endswith("_____")


def test_a_book_sentence_without_the_form_falls_back_to_the_example() -> None:
    result = pick_gap_sentence("Nothing here.", "She went to school.", ["went"])

    assert result == GapSentence("She _____ to school.", "went")


def test_there_is_no_sentence_when_neither_text_has_the_form() -> None:
    assert pick_gap_sentence("Nothing here.", "Nor here.", ["went"]) is None
    assert pick_gap_sentence(None, None, ["went"]) is None


def test_the_matching_order_is_the_same_for_the_same_session() -> None:
    assert matching_order(SESSION, ITEMS) == matching_order(SESSION, ITEMS)


def test_the_matching_order_is_a_permutation_of_the_items() -> None:
    assert sorted(matching_order(SESSION, ITEMS)) == sorted(ITEMS)


def test_the_matching_order_differs_between_sessions() -> None:
    other = UUID("00000000-0000-0000-0000-0000000000bb")

    assert matching_order(SESSION, ITEMS) != matching_order(other, ITEMS)


def test_every_occurrence_of_the_word_is_blanked_but_the_first_one_is_the_answer() -> None:
    result = make_gap_sentence("Went there, and then I went back.", ["went"])

    assert result == GapSentence("_____ there, and then I _____ back.", "Went")
