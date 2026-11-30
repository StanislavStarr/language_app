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
    FORMS = "forms"
    PAST_SIMPLE = "past_simple"


STAGE_ORDER = (
    StudyStage.INTRODUCTION,
    StudyStage.MATCHING,
    StudyStage.SENTENCE,
    StudyStage.DEFINITION,
    StudyStage.FORMS,
    StudyStage.PAST_SIMPLE,
)

STAGES_BY_KIND = {
    StudyKind.VOCABULARY: frozenset(
        {
            StudyStage.INTRODUCTION,
            StudyStage.MATCHING,
            StudyStage.SENTENCE,
            StudyStage.DEFINITION,
        }
    ),
    StudyKind.IRREGULAR_VERBS: frozenset(
        {StudyStage.INTRODUCTION, StudyStage.FORMS, StudyStage.PAST_SIMPLE}
    ),
}


class StudyMode(StrEnum):
    RANDOM = "random"
    MANUAL = "manual"
