from uuid import UUID

from pydantic import BaseModel

from app.modules.books.enums import BookErrorCode, BookFormat, BookStatus


class BookResponse(BaseModel):
    id: UUID
    title: str
    author: str | None
    format: BookFormat
    status: BookStatus
    error_code: BookErrorCode | None
    chapter_count: int
    paragraph_count: int
    word_count: int
    is_demo: bool
    progress_percent: int
