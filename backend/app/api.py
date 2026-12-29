from fastapi import APIRouter

from app.modules.auth.router import router as auth_router
from app.modules.book_qa.router import router as book_qa_router
from app.modules.book_series.router import router as book_series_router
from app.modules.books.router import cover_router as book_cover_router
from app.modules.books.router import router as books_router
from app.modules.collections.router import router as collections_router
from app.modules.enrichment.router import router as enrichment_router
from app.modules.events.router import router as events_router
from app.modules.irregular_verbs.router import router as irregular_verbs_router
from app.modules.languages.router import router as languages_router
from app.modules.lexicon.router import router as lexicon_router
from app.modules.phrasal_verbs.router import router as phrasal_verbs_router
from app.modules.study.router import router as study_router
from app.modules.support.router import router as support_router
from app.modules.users.router import router as users_router
from app.modules.vocabulary.router import router as vocabulary_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth_router)
api_router.include_router(users_router)
api_router.include_router(languages_router)
api_router.include_router(lexicon_router)
api_router.include_router(vocabulary_router)
api_router.include_router(enrichment_router)
api_router.include_router(collections_router)
api_router.include_router(books_router)
api_router.include_router(book_cover_router)
api_router.include_router(book_qa_router)
api_router.include_router(book_series_router)
api_router.include_router(study_router)
api_router.include_router(irregular_verbs_router)
api_router.include_router(phrasal_verbs_router)
api_router.include_router(events_router)
api_router.include_router(support_router)
