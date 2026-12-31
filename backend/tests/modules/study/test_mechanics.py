from random import Random

import pytest
from app.modules.study.enums import StudyStage
from app.modules.study.mechanics import (
    MECHANIC_POOL,
    Mechanic,
    choose_requested_stages,
    select_stages,
)

EXTENDED_POOL = (*MECHANIC_POOL, Mechanic(StudyStage.FORMS), Mechanic(StudyStage.PAST_SIMPLE))


@pytest.mark.parametrize("item_count", [2, 3, 4, 6])
def test_the_card_comes_first_and_three_mechanics_follow(item_count: int) -> None:
    stages = select_stages(Random(0), item_count, 0)

    assert stages[0] is StudyStage.INTRODUCTION
    assert len(stages) == 4
    assert len(set(stages)) == 4


def test_the_same_seed_gives_the_same_set_and_order() -> None:
    assert select_stages(Random(7), 6, 0) == select_stages(Random(7), 6, 0)


def test_the_order_of_the_mechanics_varies() -> None:
    orders = {tuple(select_stages(Random(seed), 6, 0)) for seed in range(30)}

    assert len(orders) > 1


def test_the_vanish_mechanic_needs_four_items() -> None:
    for item_count in (2, 3):
        seen = {stage for seed in range(40) for stage in select_stages(Random(seed), item_count, 0)}
        assert StudyStage.VANISH not in seen
    seen = {stage for seed in range(40) for stage in select_stages(Random(seed), 4, 0)}
    assert StudyStage.VANISH in seen


def test_the_assemble_mechanic_is_available_for_words_and_phrases_of_any_size() -> None:
    for item_count, phrase_count in ((2, 0), (2, 2), (6, 6)):
        seen = {
            stage
            for seed in range(60)
            for stage in select_stages(Random(seed), item_count, phrase_count)
        }
        assert StudyStage.ASSEMBLE in seen


def test_phrases_can_get_the_vanish_mechanic() -> None:
    seen = {stage for seed in range(40) for stage in select_stages(Random(seed), 5, 5)}

    assert StudyStage.VANISH in seen
    assert StudyStage.SENTENCE not in seen


def test_phrases_do_not_get_the_sentence_mechanic() -> None:
    for seed in range(20):
        assert StudyStage.SENTENCE not in select_stages(Random(seed), 3, 3)


def test_a_session_with_one_word_keeps_the_sentence_mechanic_available() -> None:
    seen = {
        stage for seed in range(20) for stage in select_stages(Random(seed), 3, 2, EXTENDED_POOL)
    }

    assert StudyStage.SENTENCE in seen


def test_phrases_get_three_mechanics_when_the_pool_has_enough() -> None:
    stages = select_stages(Random(0), 6, 6, EXTENDED_POOL)

    assert len(stages) == 4
    assert StudyStage.SENTENCE not in stages


def test_a_small_phrase_session_gets_three_phrase_mechanics() -> None:
    assert set(select_stages(Random(0), 3, 3)) == {
        StudyStage.INTRODUCTION,
        StudyStage.MATCHING,
        StudyStage.DEFINITION,
        StudyStage.ASSEMBLE,
    }


def test_requested_mechanics_follow_the_card_in_any_number() -> None:
    wanted = [StudyStage.ASSEMBLE, StudyStage.MATCHING]

    stages = choose_requested_stages(Random(0), wanted, 6, 0)

    assert stages[0] is StudyStage.INTRODUCTION
    assert sorted(stages[1:]) == sorted(wanted)


def test_no_requested_mechanics_leave_only_the_card() -> None:
    assert choose_requested_stages(Random(0), [], 6, 0) == [StudyStage.INTRODUCTION]


def test_requested_mechanics_that_the_items_cannot_support_are_dropped() -> None:
    stages = choose_requested_stages(
        Random(0), [StudyStage.VANISH, StudyStage.SENTENCE, StudyStage.MATCHING], 3, 3
    )

    assert stages == [StudyStage.INTRODUCTION, StudyStage.MATCHING]
