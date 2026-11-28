from enum import StrEnum


class BookFormat(StrEnum):
    EPUB = "epub"
    FB2 = "fb2"
    TXT = "txt"


class BookStatus(StrEnum):
    UPLOADED = "uploaded"
    PARSING = "parsing"
    INDEXING = "indexing"
    READY = "ready"
    FAILED = "failed"


class BookErrorCode(StrEnum):
    UNSUPPORTED_FORMAT = "unsupported_format"
    CORRUPTED_FILE = "corrupted_file"
    TOO_LARGE = "too_large"
    NOT_ENGLISH = "not_english"
    EMPTY_BOOK = "empty_book"
    PROCESSING_FAILED = "processing_failed"


PROCESSED_STATUSES = frozenset({BookStatus.INDEXING, BookStatus.READY})
READABLE_STATUSES = frozenset({BookStatus.INDEXING, BookStatus.READY})
