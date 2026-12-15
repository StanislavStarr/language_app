from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from app.modules.books.constants import MAX_BOOKMARK_COMMENT_LENGTH
from app.modules.books.enums import BookErrorCode, BookFormat, BookStatus


def _blank_to_none(value: str | None) -> str | None:
    if value is None:
        return None
    return value.strip() or None


type BookmarkComment = Annotated[
    str | None, Field(max_length=MAX_BOOKMARK_COMMENT_LENGTH), AfterValidator(_blank_to_none)
]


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
    has_cover: bool
    is_demo: bool
    paragraph_position: int
    progress_percent: int
    last_read_at: datetime | None


class TocEntry(BaseModel):
    chapter_index: int
    title: str
    start_position: int
    paragraph_count: int


class ParagraphResponse(BaseModel):
    id: int
    position: int
    text: str


class ChapterResponse(BaseModel):
    chapter_index: int
    title: str
    paragraphs: list[ParagraphResponse]


class ProgressUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    paragraph_position: int = Field(ge=0)


class ProgressResponse(BaseModel):
    paragraph_position: int
    progress_percent: int


class BookSpan(BaseModel):
    model_config = ConfigDict(extra="forbid")

    book_id: UUID
    paragraph_id: int
    char_start: int = Field(ge=0)
    char_end: int = Field(ge=1)


class BookmarkCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    paragraph_id: int
    char_start: int = Field(ge=0)
    char_end: int = Field(ge=1)
    comment: BookmarkComment = None


class BookmarkUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    comment: BookmarkComment


class BookmarkResponse(BaseModel):
    id: UUID
    paragraph_id: int
    char_start: int
    char_end: int
    text: str
    comment: str | None
    chapter_index: int
    paragraph_position: int
    progress_percent: int
    created_at: datetime
