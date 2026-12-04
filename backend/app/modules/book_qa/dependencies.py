from typing import Annotated

from fastapi import Depends, Request

from app.core.config import get_settings
from app.core.database import SessionDep
from app.integrations.embeddings.provider import EmbeddingProvider
from app.modules.book_qa.repository import ChunkRepository, QuestionRepository
from app.modules.book_qa.search import ChunkSearch, params_from_settings
from app.modules.book_qa.service import BookQuestionService, QuestionCollaborators
from app.modules.book_series.dependencies import SeriesServiceDep
from app.modules.books.qa_access import BookQaAccess
from app.modules.books.repository import BookRepository
from app.modules.events.recorder import EventRecorder
from app.modules.lexicon.dependencies import LexiconProvidersDep
from app.modules.usage.dependencies import UsageServiceDep


def get_embedding_provider(request: Request) -> EmbeddingProvider | None:
    embeddings: EmbeddingProvider | None = request.app.state.embeddings
    return embeddings


type EmbeddingProviderDep = Annotated[EmbeddingProvider | None, Depends(get_embedding_provider)]


def get_book_question_service(
    session: SessionDep,
    usage: UsageServiceDep,
    series: SeriesServiceDep,
    providers: LexiconProvidersDep,
    embeddings: EmbeddingProviderDep,
) -> BookQuestionService:
    chunks = ChunkRepository(session)
    return BookQuestionService(
        session,
        chunks,
        QuestionRepository(session),
        QuestionCollaborators(
            reading=BookQaAccess(session, BookRepository(session)),
            series=series,
            usage=usage,
            search=ChunkSearch(chunks, params_from_settings(get_settings())),
            embeddings=embeddings,
            ai=providers.ai,
            events=EventRecorder(session),
        ),
    )


type BookQuestionServiceDep = Annotated[BookQuestionService, Depends(get_book_question_service)]
