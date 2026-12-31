from collections.abc import Sequence
from dataclasses import dataclass
from random import Random

from app.modules.study.constants import MECHANICS_PER_SESSION, VANISH_MIN_ITEMS
from app.modules.study.enums import StudyStage


@dataclass(frozen=True, slots=True)
class Mechanic:
    stage: StudyStage
    min_items: int = 0
    words_only: bool = False


MECHANIC_POOL = (
    Mechanic(StudyStage.MATCHING),
    Mechanic(StudyStage.SENTENCE, words_only=True),
    Mechanic(StudyStage.DEFINITION),
    Mechanic(StudyStage.VANISH, min_items=VANISH_MIN_ITEMS),
    Mechanic(StudyStage.ASSEMBLE),
)


def is_available(mechanic: Mechanic, item_count: int, phrase_count: int) -> bool:
    if item_count < mechanic.min_items:
        return False
    return not mechanic.words_only or item_count > phrase_count


def choose_requested_stages(
    rng: Random,
    requested: Sequence[StudyStage],
    item_count: int,
    phrase_count: int,
    pool: Sequence[Mechanic] = MECHANIC_POOL,
) -> list[StudyStage]:
    available = {
        mechanic.stage for mechanic in pool if is_available(mechanic, item_count, phrase_count)
    }
    chosen = [stage for stage in requested if stage in available]
    return [StudyStage.INTRODUCTION, *rng.sample(chosen, k=len(chosen))]


def select_stages(
    rng: Random,
    item_count: int,
    phrase_count: int,
    pool: Sequence[Mechanic] = MECHANIC_POOL,
) -> list[StudyStage]:
    available = [
        mechanic.stage for mechanic in pool if is_available(mechanic, item_count, phrase_count)
    ]
    chosen = rng.sample(available, k=min(MECHANICS_PER_SESSION, len(available)))
    return [StudyStage.INTRODUCTION, *chosen]
