from enum import StrEnum


class StudyKind(StrEnum):
    VOCABULARY = "vocabulary"
    IRREGULAR_VERBS = "irregular_verbs"


class StudyStatus(StrEnum):
    ACTIVE = "active"
    COMPLETED = "completed"
    ABANDONED = "abandoned"


class StudyStage(StrEnum):
    INTRODUCTION = "introduction"
    MATCHING = "matching"
    SENTENCE = "sentence"
    DEFINITION = "definition"


STAGE_ORDER = (
    StudyStage.INTRODUCTION,
    StudyStage.MATCHING,
    StudyStage.SENTENCE,
    StudyStage.DEFINITION,
)


class StudyMode(StrEnum):
    RANDOM = "random"
    MANUAL = "manual"
