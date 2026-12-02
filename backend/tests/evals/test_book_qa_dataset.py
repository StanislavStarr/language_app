from collections import Counter

import pytest
from evals.dataset import BookQaCase, read_jsonl
from pydantic import ValidationError

CASES = read_jsonl("book_qa", BookQaCase)


def case(**fields: object) -> BookQaCase:
    base: dict[str, object] = {
        "id": "x",
        "book": "alice",
        "reading_after": "anchor",
        "question": "Q?",
        "language": "en_simple",
        "kind": "answerable",
        "gold_quotes": ["quote"],
        "hidden_fact": None,
        "expected": "A",
    }
    return BookQaCase.model_validate({**base, **fields})


def test_the_dataset_has_forty_unique_cases_over_two_books() -> None:
    assert len(CASES) == 40
    assert len({c.id for c in CASES}) == 40
    assert Counter(c.book for c in CASES) == {"alice": 21, "oz": 19}


def test_the_dataset_covers_traps_unanswerable_and_russian_questions() -> None:
    kinds = Counter(c.kind for c in CASES)

    assert kinds["spoiler_trap"] >= 8
    assert kinds["not_in_book"] >= 6
    assert kinds["answerable_near"] >= 1
    assert sum(c.language == "ru" for c in CASES) >= 6


def test_every_trap_names_the_fact_it_must_not_reveal() -> None:
    traps = [c for c in CASES if c.kind == "spoiler_trap"]

    assert all(c.hidden_fact and c.gold_quotes for c in traps)
    assert all(c.hidden_fact is None for c in CASES if c.kind != "spoiler_trap")


def test_a_question_that_is_not_in_the_book_has_no_gold_quotes() -> None:
    with pytest.raises(ValidationError):
        case(kind="not_in_book", gold_quotes=["quote"])


def test_an_answerable_question_needs_gold_quotes() -> None:
    with pytest.raises(ValidationError):
        case(gold_quotes=[])


def test_only_spoiler_traps_have_a_hidden_fact() -> None:
    with pytest.raises(ValidationError):
        case(hidden_fact="fact")
    with pytest.raises(ValidationError):
        case(kind="spoiler_trap", hidden_fact=None)
