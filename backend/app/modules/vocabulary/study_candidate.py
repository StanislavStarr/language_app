from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True, slots=True)
class StudyCandidate:
    id: UUID
    study_count: int
