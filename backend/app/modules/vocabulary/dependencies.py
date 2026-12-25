from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.books.selection_service import build_book_selections
from app.modules.collections.dependencies import CollectionServiceDep
from app.modules.events.recorder import EventRecorder
from app.modules.lexicon.catalog import build_meaning_catalog
from app.modules.lexicon.vocabulary_text_rule import build_vocabulary_text_rule
from app.modules.vocabulary.repository import VocabularyRepository
from app.modules.vocabulary.service import VocabularyCollaborators, VocabularyService


def get_vocabulary_service(
    session: SessionDep,
    collections: CollectionServiceDep,
) -> VocabularyService:
    return VocabularyService(
        session,
        VocabularyRepository(session),
        VocabularyCollaborators(
            collections,
            build_meaning_catalog(session),
            build_book_selections(session),
            EventRecorder(session),
            build_vocabulary_text_rule(session),
        ),
    )


type VocabularyServiceDep = Annotated[VocabularyService, Depends(get_vocabulary_service)]
