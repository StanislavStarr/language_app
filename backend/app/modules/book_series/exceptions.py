from uuid import UUID

from fastapi import status

from app.core.errors import AppError


class SeriesNotFoundError(AppError):
    code = "series_not_found"
    status_code = status.HTTP_404_NOT_FOUND

    def __init__(self, series_id: UUID) -> None:
        super().__init__("Series not found", {"series_id": str(series_id)})


class SeriesBookNotFoundError(AppError):
    code = "book_not_found"
    status_code = status.HTTP_404_NOT_FOUND

    def __init__(self, book_id: UUID) -> None:
        super().__init__("Book not found", {"book_id": str(book_id)})


class BookAlreadyInSeriesError(AppError):
    code = "book_already_in_series"
    status_code = status.HTTP_409_CONFLICT

    def __init__(self, book_id: UUID) -> None:
        super().__init__("The book is already in another series", {"book_id": str(book_id)})


class SeriesLimitReachedError(AppError):
    code = "series_limit_reached"
    status_code = status.HTTP_409_CONFLICT

    def __init__(self, limit: int) -> None:
        super().__init__("Too many series", {"limit": limit})
