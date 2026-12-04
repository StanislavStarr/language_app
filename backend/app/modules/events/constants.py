from app.modules.events.enums import EventName

EVENT_NAME_MAX_LENGTH = 32
MAX_BATCH_SIZE = 20
MAX_PAYLOAD_VALUE_LENGTH = 64

CLIENT_EVENT_PAYLOAD_KEYS: dict[EventName, frozenset[str]] = {
    EventName.BOOK_OPENED: frozenset({"book_id"}),
    EventName.WORD_TAPPED: frozenset({"book_id"}),
    EventName.MEANING_CHOSEN: frozenset({"accepted_recommendation"}),
    EventName.STUDY_STAGE_COMPLETED: frozenset({"stage", "kind"}),
}

UUID_PATTERN = r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
CODE_PATTERN = r"[a-z_]{1,32}"
CLIENT_PAYLOAD_PATTERNS: dict[str, str] = {
    "book_id": UUID_PATTERN,
    "stage": CODE_PATTERN,
    "kind": CODE_PATTERN,
}
CLIENT_PAYLOAD_FLAGS = frozenset({"accepted_recommendation"})
