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


class DemoBookReadOnlyError(AppError):
    code = "demo_book_read_only"
    status_code = status.HTTP_403_FORBIDDEN

    def __init__(self) -> None:
        super().__init__("Demo books cannot be deleted")
