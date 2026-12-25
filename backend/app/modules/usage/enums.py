from enum import StrEnum


class UsageKind(StrEnum):
    AI_LOOKUP = "ai_lookup"
    BOOK_QUESTION = "book_question"
    BOOK_UPLOAD = "book_upload"
    ENRICHMENT = "enrichment"
    TEXT_TRANSLATION = "text_translation"
