from collections.abc import Sequence
from dataclasses import dataclass
from uuid import UUID

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.ai.calls import call_with_one_retry
from app.integrations.ai.provider import (
    AIProvider,
    AnswerBookQuestionRequest,
    AnswerStyle,
    BookPassage,
    PastQuestion,
)
from app.integrations.ai.schemas.book_answer import BookAnswerOutput
from app.integrations.embeddings.provider import EmbeddingError, EmbeddingProvider
from app.modules.book_qa.constants import HISTORY_PAIRS, SNIPPET_CHARS
from app.modules.book_qa.exceptions import BookNotIndexedError, BookQaUnavailableError
from app.modules.book_qa.models import BookQuestion
from app.modules.book_qa.reading import BookReading
from app.modules.book_qa.repository import ChunkRepository, QuestionRepository
from app.modules.book_qa.schemas import Citation, CitationData, QuestionCreate, QuestionResponse
from app.modules.book_qa.search import ChunkSearch
from app.modules.book_qa.search_types import ChunkHit, SearchScope
from app.modules.usage.enums import UsageKind
from app.modules.usage.service import UsageService
from app.modules.users.enums import AnswerLanguage
from app.modules.users.models import User

logger = structlog.get_logger()

NOT_FOUND_ANSWERS = {
    AnswerLanguage.EN_SIMPLE: "I could not find the answer in the part of the book you have read.",
    AnswerLanguage.RU: "В прочитанной части книги ответа нет.",  # noqa: RUF001
}
NO_MODEL = "none"
NO_PROMPT = "none"


@dataclass(frozen=True, slots=True)
class QuestionCollaborators:
    reading: BookReading
    usage: UsageService
    search: ChunkSearch
    embeddings: EmbeddingProvider | None
    ai: AIProvider | None


@dataclass(frozen=True, slots=True)
class Answer:
    text: str
    found_in_text: bool
    citations: list[CitationData]
    model: str
    prompt_version: str
    input_tokens: int
    output_tokens: int


class BookQuestionService:
    def __init__(
        self,
        session: AsyncSession,
        chunks: ChunkRepository,
        questions: QuestionRepository,
        collaborators: QuestionCollaborators,
    ) -> None:
        self._session = session
        self._chunks = chunks
        self._questions = questions
        self._reading = collaborators.reading
        self._usage = collaborators.usage
        self._search = collaborators.search
        self._embeddings = collaborators.embeddings
        self._ai = collaborators.ai

    async def ask(self, user: User, book_id: UUID, payload: QuestionCreate) -> QuestionResponse:
        context = await self._reading.reading_context(user.id, book_id)
        if not context.ready or await self._chunks.count(book_id) == 0:
            raise BookNotIndexedError(book_id)
        await self._usage.consume(user.id, UsageKind.BOOK_QUESTION)
        hits = await self._find_passages(book_id, context.position, payload.question)
        history = await self._questions.latest(user.id, book_id, HISTORY_PAIRS)
        answer = await self._answer(user, payload, hits, history)
        record = BookQuestion(
            user_id=user.id,
            book_id=book_id,
            question=payload.question,
            answer=answer.text,
            answer_language=payload.answer_language,
            reading_position=context.position,
            citations=answer.citations,
            found_in_text=answer.found_in_text,
            model=answer.model,
            prompt_version=answer.prompt_version,
            input_tokens=answer.input_tokens,
            output_tokens=answer.output_tokens,
        )
        self._questions.add(record)
        await self._session.commit()
        await self._session.refresh(record)
        return to_response(record)

    async def list_questions(self, user: User, book_id: UUID, limit: int) -> list[QuestionResponse]:
        await self._reading.reading_context(user.id, book_id)
        records = await self._questions.latest(user.id, book_id, limit)
        return [to_response(record) for record in records]

    async def _find_passages(self, book_id: UUID, position: int, question: str) -> list[ChunkHit]:
        if self._embeddings is None:
            raise BookQaUnavailableError
        try:
            [vector] = await self._embeddings.embed([question])
        except EmbeddingError as error:
            logger.warning("book_question_embedding_failed")
            raise BookQaUnavailableError from error
        return await self._search.search([SearchScope(book_id, position)], vector, question)

    async def _answer(
        self,
        user: User,
        payload: QuestionCreate,
        hits: Sequence[ChunkHit],
        history: Sequence[BookQuestion],
    ) -> Answer:
        if not hits:
            return Answer(
                NOT_FOUND_ANSWERS[payload.answer_language], False, [], NO_MODEL, NO_PROMPT, 0, 0
            )
        ai = self._ai
        if ai is None:
            raise BookQaUnavailableError
        titles = await self._reading.chapter_titles([hit.chapter_id for hit in hits])
        request = AnswerBookQuestionRequest(
            question=payload.question,
            answer_style=answer_style(payload.answer_language),
            cefr_level=user.cefr_level.value,
            passages=tuple(
                BookPassage(hit.id, titles.get(hit.chapter_id, ""), hit.text) for hit in hits
            ),
            history=tuple(PastQuestion(past.question, past.answer) for past in reversed(history)),
        )
        result = await call_with_one_retry(
            "answer_book_question", lambda: ai.answer_book_question(request)
        )
        if result is None:
            raise BookQaUnavailableError
        found, citations = verified_citations(result.value, hits, titles)
        return Answer(
            result.value.answer.strip(),
            found,
            citations,
            result.model,
            result.prompt_version,
            result.usage.input_tokens,
            result.usage.output_tokens,
        )


def answer_style(language: AnswerLanguage) -> AnswerStyle:
    return "ru" if language == AnswerLanguage.RU else "en_simple"


def verified_citations(
    output: BookAnswerOutput, hits: Sequence[ChunkHit], titles: dict[int, str]
) -> tuple[bool, list[CitationData]]:
    by_id = {hit.id: hit for hit in hits}
    cited = [
        by_id[chunk_id] for chunk_id in dict.fromkeys(output.cited_chunk_ids) if chunk_id in by_id
    ]
    if not output.found_in_text or not cited:
        return False, []
    return True, [
        CitationData(
            chunk_id=hit.id,
            chapter_title=titles.get(hit.chapter_id, ""),
            paragraph_position=hit.start_position,
            snippet=hit.text[:SNIPPET_CHARS],
        )
        for hit in cited
    ]


def to_response(record: BookQuestion) -> QuestionResponse:
    return QuestionResponse(
        id=record.id,
        question=record.question,
        answer=record.answer,
        answer_language=record.answer_language,
        found_in_text=record.found_in_text,
        citations=[Citation.model_validate(citation) for citation in record.citations],
        created_at=record.created_at,
    )
