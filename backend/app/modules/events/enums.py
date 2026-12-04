from enum import StrEnum


class EventName(StrEnum):
    ONBOARDING_COMPLETED = "onboarding_completed"
    BOOK_UPLOADED = "book_uploaded"
    BOOK_READY = "book_ready"
    BOOK_OPENED = "book_opened"
    WORD_TAPPED = "word_tapped"
    MEANING_CHOSEN = "meaning_chosen"
    WORD_ADDED = "word_added"
    COLLECTION_CREATED = "collection_created"
    BOOK_QUESTION_ASKED = "book_question_asked"
    STUDY_STARTED = "study_started"
    STUDY_STAGE_COMPLETED = "study_stage_completed"
    STUDY_COMPLETED = "study_completed"
