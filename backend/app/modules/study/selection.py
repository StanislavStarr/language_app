from collections.abc import Sequence
from random import Random
from uuid import UUID

from app.modules.vocabulary.study_candidate import StudyCandidate


def choose_random(candidates: Sequence[StudyCandidate], size: int, rng: Random) -> list[UUID]:
    fresh = [candidate for candidate in candidates if candidate.study_count == 0]
    studied = [candidate for candidate in candidates if candidate.study_count > 0]
    rng.shuffle(fresh)
    rng.shuffle(studied)
    return [candidate.id for candidate in [*fresh, *studied][:size]]


def choose_manual(candidates: Sequence[StudyCandidate], item_ids: Sequence[UUID]) -> list[UUID]:
    available = {candidate.id for candidate in candidates}
    return [item_id for item_id in item_ids if item_id in available]
