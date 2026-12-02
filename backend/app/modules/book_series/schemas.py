from typing import Annotated, Self
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.modules.book_series.constants import MAX_BOOKS_PER_SERIES, SERIES_TITLE_MAX_LENGTH
from app.modules.books.enums import BookStatus

type SeriesTitle = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=SERIES_TITLE_MAX_LENGTH),
]


class SeriesWrite(BaseModel):
    title: SeriesTitle
    book_ids: Annotated[list[UUID], Field(min_length=1, max_length=MAX_BOOKS_PER_SERIES)]

    @model_validator(mode="after")
    def books_are_distinct(self) -> Self:
        if len(set(self.book_ids)) != len(self.book_ids):
            message = "a book can be listed only once"
            raise ValueError(message)
        return self


class SeriesBook(BaseModel):
    id: UUID
    title: str
    status: BookStatus
    volume: int


class SeriesResponse(BaseModel):
    id: UUID
    title: str
    books: list[SeriesBook]
