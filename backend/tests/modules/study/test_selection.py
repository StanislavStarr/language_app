from random import Random
from uuid import UUID

from app.modules.study.selection import choose_manual, choose_random
from app.modules.vocabulary.study_candidate import StudyCandidate


def candidate(number: int, study_count: int = 0) -> StudyCandidate:
    return StudyCandidate(UUID(int=number), study_count)


def test_words_that_were_never_studied_come_first() -> None:
    candidates = [candidate(1, 3), candidate(2), candidate(3, 1), candidate(4)]

    chosen = choose_random(candidates, 2, Random(0))

    assert set(chosen) == {UUID(int=2), UUID(int=4)}


def test_studied_words_fill_the_rest_after_the_new_ones() -> None:
    candidates = [candidate(1, 3), candidate(2), candidate(3, 1)]

    chosen = choose_random(candidates, 3, Random(0))

    assert chosen[0] == UUID(int=2)
    assert set(chosen) == {UUID(int=1), UUID(int=2), UUID(int=3)}


def test_fewer_candidates_than_the_size_are_all_taken() -> None:
    assert len(choose_random([candidate(1), candidate(2)], 10, Random(0))) == 2


def test_the_random_choice_follows_the_given_generator() -> None:
    candidates = [candidate(number) for number in range(20)]

    assert choose_random(candidates, 5, Random(1)) == choose_random(candidates, 5, Random(1))
    assert choose_random(candidates, 5, Random(1)) != choose_random(candidates, 5, Random(2))


def test_the_manual_choice_keeps_the_order_the_user_gave() -> None:
    candidates = [candidate(1), candidate(2), candidate(3)]

    assert choose_manual(candidates, [UUID(int=3), UUID(int=1)]) == [UUID(int=3), UUID(int=1)]


def test_the_manual_choice_drops_words_that_are_not_available() -> None:
    assert choose_manual([candidate(1)], [UUID(int=1), UUID(int=9)]) == [UUID(int=1)]
