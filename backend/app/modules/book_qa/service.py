from collections.abc import Sequence
from dataclasses import dataclass
from uuid import UUID

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.ai.provider import PastQuestion
from app.integrations.ai.tiers import AIProviders
from app.integrations.embeddings.provider import EmbeddingError, EmbeddingProvider
from app.modules.book_qa.answering import (
    Answer,
    AnswerContext,
    answer_from_passages,
    no_passages_answer,
)
from app.modules.book_qa.constants import HISTORY_PAIRS
from app.modules.book_qa.exceptions import BookNotIndexedError, BookQaUnavailableError
from app.modules.book_qa.language import resolve_answer_language
from app.modules.book_qa.models import BookQuestion
from app.modules.book_qa.reading import BookReading, EarlierVolumes, ReadingContext, Volume
from app.modules.book_qa.repository import ChunkRepository, QuestionRepository
from app.modules.book_qa.schemas import Citation, QuestionCreate, QuestionResponse
from app.modules.book_qa.scopes import search_scopes
from app.modules.book_qa.search import ChunkSearch
from app.modules.book_qa.search_types import ChunkHit, SearchScope
from app.modules.events.enums import EventName
from app.modules.events.recorder import EventRecorder
from app.modules.usage.ai_choice import provider_for_plan
from app.modules.usage.enums import UsageKind
from app.modules.usage.service import UsageService
from app.modules.users.enums import AnswerLanguage
from app.modules.users.models import User

logger = structlog.get_logger()


@dataclass(frozen=True, slots=True)
class QuestionCollaborators:
    reading: BookReading
    series: EarlierVolumes
    usage: UsageService
    search: ChunkSearch
    embeddings: EmbeddingProvider | None
    ai: AIProviders
    events: EventRecorder


@dataclass(frozen=True, slots=True)
class BookNames:
    current: UUID
    titles: dict[UUID, str]


@dataclass(frozen=True, slots=True)
class Asked:
    question: str
    language: AnswerLanguage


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
        self._series = collaborators.series
        self._usage = collaborators.usage
        self._search = collaborators.search
        self._embeddings = collaborators.embeddings
        self._ai = collaborators.ai
        self._events = collaborators.events

    async def ask(self, user: User, book_id: UUID, payload: QuestionCreate) -> QuestionResponse:
        context = await self._reading.reading_context(user.id, book_id)
        if not context.ready or await self._chunks.count(book_id) == 0:
            raise BookNotIndexedError(book_id)
        await self._usage.consume(user.id, user.plan, UsageKind.BOOK_QUESTION)
        volumes = await self._series.earlier_volumes(user.id, book_id)
        scopes = search_scopes(book_id, context.position, [v.book_id for v in volumes if v.ready])
        hits = await self._find_passages(scopes, payload.question)
        history = await self._questions.latest(user.id, book_id, HISTORY_PAIRS)
        names = BookNames(book_id, book_titles(context, volumes))
        language = resolve_answer_language(
            payload.question, payload.answer_language, user.answer_language
        )
        asked = Asked(payload.question, language)
        answer = await self._answer(user, asked, hits, history, names)
        record = BookQuestion(
            user_id=user.id,
            book_id=book_id,
            question=payload.question,
            answer=answer.text,
            answer_language=language,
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
        await self._events.record(
            user.id, EventName.BOOK_QUESTION_ASKED, {"found_in_text": answer.found_in_text}
        )
        return to_response(record)

    async def list_questions(self, user: User, book_id: UUID, limit: int) -> list[QuestionResponse]:
        await self._reading.reading_context(user.id, book_id)
        records = await self._questions.latest(user.id, book_id, limit)
        return [to_response(record) for record in records]

    async def _find_passages(self, scopes: Sequence[SearchScope], question: str) -> list[ChunkHit]:
        if self._embeddings is None:
            raise BookQaUnavailableError
        try:
            [vector] = await self._embeddings.embed([question])
        except EmbeddingError as error:
            logger.warning("book_question_embedding_failed")
            raise BookQaUnavailableError from error
        return await self._search.search(scopes, vector, question)

    async def _answer(
        self,
        user: User,
        asked: Asked,
        hits: Sequence[ChunkHit],
        history: Sequence[BookQuestion],
        names: BookNames,
    ) -> Answer:
        if not hits:
            return no_passages_answer(asked.language)
        ai = provider_for_plan(self._ai, user.plan)
        if ai is None:
            raise BookQaUnavailableError
        context = AnswerContext(
            question=asked.question,
            language=asked.language,
            cefr_level=user.cefr_level.value,
            hits=hits,
            titles=await self._reading.chapter_titles([hit.chapter_id for hit in hits]),
            history=[PastQuestion(past.question, past.answer) for past in reversed(history)],
            book_id=names.current,
            book_titles=names.titles,
        )
        answer = await answer_from_passages(ai, context)
        if answer is None:
            raise BookQaUnavailableError
        return answer


def book_titles(context: ReadingContext, volumes: Sequence[Volume]) -> dict[UUID, str]:
    return {context.book_id: context.title, **{volume.book_id: volume.title for volume in volumes}}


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
