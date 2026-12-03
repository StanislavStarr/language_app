from datetime import datetime
from typing import Annotated, NotRequired, TypedDict
from uuid import UUID

from pydantic import BaseModel, StringConstraints

from app.modules.book_qa.constants import QUESTION_MAX_LENGTH
from app.modules.book_qa.language import AnswerLanguageChoice
from app.modules.users.enums import AnswerLanguage


class CitationData(TypedDict):
    chunk_id: int
    chapter_title: str
    paragraph_position: int
    snippet: str
    book_id: NotRequired[str]
    book_title: NotRequired[str]


class QuestionCreate(BaseModel):
    question: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=QUESTION_MAX_LENGTH)
    ]
    answer_language: AnswerLanguageChoice = AnswerLanguageChoice.AUTO


class Citation(BaseModel):
    chunk_id: int
    chapter_title: str
    paragraph_position: int
    snippet: str
    book_id: UUID | None = None
    book_title: str | None = None


class QuestionResponse(BaseModel):
    id: UUID
    question: str
    answer: str
    answer_language: AnswerLanguage
    found_in_text: bool
    citations: list[Citation]
    created_at: datetime
