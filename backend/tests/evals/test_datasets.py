from collections import Counter

from evals.dataset import ContentCase, SenseCase, read_jsonl


def test_sense_selection_dataset_is_consistent_and_covers_no_fit_cases() -> None:
    cases = read_jsonl("sense_selection", SenseCase)

    assert len(cases) == 100
    assert len({case.id for case in cases}) == 100
    assert sum(case.expected_id is None for case in cases) >= 15
    for case in cases:
        ids = [candidate.id for candidate in case.candidates]
        assert len(ids) == len(set(ids)) >= 2
        assert case.expected_id is None or case.expected_id in ids


def test_sense_selection_dataset_covers_many_words_and_has_a_book_part() -> None:
    cases = read_jsonl("sense_selection", SenseCase)

    per_word = Counter(case.word for case in cases)

    assert len(per_word) >= 25
    assert sum(case.id.startswith("book-") for case in cases) == 60


def test_meaning_content_dataset_has_thirty_meanings_at_two_levels() -> None:
    cases = read_jsonl("meaning_content", ContentCase)

    assert len(cases) == 30
    assert len({case.id for case in cases}) == 30
    assert {tuple(case.levels) for case in cases} == {("A2", "B2")}
    assert all(case.gloss and case.part_of_speech for case in cases)


def test_limit_takes_the_first_cases() -> None:
    assert [c.id for c in read_jsonl("sense_selection", SenseCase, 3)] == [
        "bank-money",
        "bank-river",
        "bank-verb",
    ]
