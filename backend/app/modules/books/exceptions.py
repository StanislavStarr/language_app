from uuid import UUID

from fastapi import status

from app.core.errors import AppError


class FileTooLargeError(AppError):
    code = "file_too_large"
    status_code = status.HTTP_413_CONTENT_TOO_LARGE

    def __init__(self, limit_bytes: int) -> None:
        super().__init__("The book file is too large", {"limit_bytes": limit_bytes})


class UnsupportedBookFormatError(AppError):
    code = "unsupported_book_format"
    status_code = status.HTTP_415_UNSUPPORTED_MEDIA_TYPE

    def __init__(self) -> None:
        super().__init__("Only EPUB, FB2 and TXT books are supported")


class BookLimitReachedError(AppError):
    code = "book_limit_reached"
    status_code = status.HTTP_409_CONFLICT

    def __init__(self, limit: int) -> None:
        super().__init__("Too many books", {"limit": limit})


class BookNotFoundError(AppError):
    code = "book_not_found"
    status_code = status.HTTP_404_NOT_FOUND

    def __init__(self, book_id: UUID) -> None:
        super().__init__("Book not found", {"book_id": str(book_id)})


class BookCoverNotFoundError(AppError):
    code = "book_cover_not_found"
    status_code = status.HTTP_404_NOT_FOUND

    def __init__(self, book_id: UUID) -> None:
        super().__init__("The book has no cover", {"book_id": str(book_id)})


class DemoBookReadOnlyError(AppError):
    code = "demo_book_read_only"
    status_code = status.HTTP_403_FORBIDDEN

    def __init__(self) -> None:
        super().__init__("Demo books cannot be deleted")


class BookNotReadyError(AppError):
    code = "book_not_ready"
    status_code = status.HTTP_409_CONFLICT

    def __init__(self, book_id: UUID) -> None:
        super().__init__("The book is still being processed", {"book_id": str(book_id)})


class ChapterNotFoundError(AppError):
    code = "chapter_not_found"
    status_code = status.HTTP_404_NOT_FOUND

    def __init__(self, chapter_index: int) -> None:
        super().__init__("Chapter not found", {"chapter_index": chapter_index})


class InvalidProgressPositionError(AppError):
    code = "invalid_progress_position"
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

    def __init__(self, position: int, paragraph_count: int) -> None:
        super().__init__(
            "The position is outside the book",
            {"paragraph_position": position, "paragraph_count": paragraph_count},
        )


class ParagraphNotFoundError(AppError):
    code = "paragraph_not_found"
    status_code = status.HTTP_404_NOT_FOUND

    def __init__(self, paragraph_id: int) -> None:
        super().__init__("Paragraph not found in this book", {"paragraph_id": paragraph_id})


class InvalidSpanError(AppError):
    code = "invalid_span"
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

    def __init__(self) -> None:
        super().__init__("The selection must be 1-5 words inside the paragraph")


class PhraseCrossesSentenceError(AppError):
    code = "phrase_crosses_sentence"
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

    def __init__(self) -> None:
        super().__init__("The selection crosses a sentence boundary")


class BookmarkNotFoundError(AppError):
    code = "bookmark_not_found"
    status_code = status.HTTP_404_NOT_FOUND

    def __init__(self, bookmark_id: UUID) -> None:
        super().__init__("Bookmark not found", {"bookmark_id": str(bookmark_id)})


class InvalidBookmarkSpanError(AppError):
    code = "invalid_bookmark_span"
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

    def __init__(self, limit: int) -> None:
        super().__init__("The bookmarked text must be inside the paragraph", {"limit": limit})


class BookmarkOverlapsError(AppError):
    code = "bookmark_overlaps"
    status_code = status.HTTP_409_CONFLICT

    def __init__(self) -> None:
        super().__init__("This text is already bookmarked")


class BookmarkLimitReachedError(AppError):
    code = "bookmark_limit_reached"
    status_code = status.HTTP_409_CONFLICT

    def __init__(self, limit: int) -> None:
        super().__init__("Too many bookmarks in this book", {"limit": limit})
