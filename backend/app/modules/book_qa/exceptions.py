from uuid import UUID

from fastapi import status

from app.core.errors import AppError


class BookNotIndexedError(AppError):
    code = "book_not_indexed"
    status_code = status.HTTP_409_CONFLICT

    def __init__(self, book_id: UUID) -> None:
        super().__init__("The book is not ready for questions", {"book_id": str(book_id)})


class BookQaUnavailableError(AppError):
    code = "ai_temporarily_unavailable"
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    def __init__(self) -> None:
        super().__init__("AI is temporarily unavailable")
