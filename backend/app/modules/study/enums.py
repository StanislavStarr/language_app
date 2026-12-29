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
    VANISH = "vanish"
    SUITCASE = "suitcase"
    ASSEMBLE = "assemble"
    FORMS = "forms"
    PAST_SIMPLE = "past_simple"


DEFAULT_STAGES_BY_KIND = {
    StudyKind.VOCABULARY: (
        StudyStage.INTRODUCTION,
        StudyStage.MATCHING,
        StudyStage.SENTENCE,
        StudyStage.DEFINITION,
    ),
    StudyKind.IRREGULAR_VERBS: (
        StudyStage.INTRODUCTION,
        StudyStage.FORMS,
        StudyStage.PAST_SIMPLE,
    ),
}


VERB_SESSION_STAGES = (
    StudyStage.INTRODUCTION,
    StudyStage.SUITCASE,
    StudyStage.FORMS,
    StudyStage.PAST_SIMPLE,
)


class StudyMode(StrEnum):
    RANDOM = "random"
    MANUAL = "manual"
