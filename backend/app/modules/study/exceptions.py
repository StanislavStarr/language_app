from uuid import UUID

from fastapi import status

from app.core.errors import AppError


class NotEnoughWordsError(AppError):
    code = "not_enough_words"
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

    def __init__(self, available: int, required: int) -> None:
        super().__init__(
            "Not enough words ready for study", {"available": available, "required": required}
        )


class InvalidStudyItemsError(AppError):
    code = "invalid_study_items"
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

    def __init__(self, item_ids: list[UUID]) -> None:
        super().__init__(
            "Some words are not ready for study", {"item_ids": [str(item) for item in item_ids]}
        )


class StudySessionNotFoundError(AppError):
    code = "study_session_not_found"
    status_code = status.HTTP_404_NOT_FOUND

    def __init__(self) -> None:
        super().__init__("Study session not found")


class StudySessionNotActiveError(AppError):
    code = "study_session_not_active"
    status_code = status.HTTP_409_CONFLICT

    def __init__(self, session_id: UUID) -> None:
        super().__init__("The study session is not active", {"session_id": str(session_id)})


class InvalidStudyProgressError(AppError):
    code = "invalid_study_progress"
    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT

    def __init__(self, reason: str) -> None:
        super().__init__("The study progress is not valid", {"reason": reason})
