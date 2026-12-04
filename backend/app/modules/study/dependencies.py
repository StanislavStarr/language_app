from random import Random, SystemRandom
from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.collections.dependencies import CollectionServiceDep
from app.modules.events.recorder import EventRecorder
from app.modules.irregular_verbs.dependencies import IrregularVerbServiceDep
from app.modules.lexicon.catalog import build_meaning_catalog
from app.modules.study.repository import StudyRepository
from app.modules.study.service import StudyCollaborators, StudyService
from app.modules.vocabulary.dependencies import VocabularyServiceDep


def get_study_rng() -> Random:
    return SystemRandom()


def get_study_service(
    session: SessionDep,
    vocabulary: VocabularyServiceDep,
    collections: CollectionServiceDep,
    verbs: IrregularVerbServiceDep,
    rng: Annotated[Random, Depends(get_study_rng)],
) -> StudyService:
    return StudyService(
        session,
        StudyRepository(session),
        StudyCollaborators(
            vocabulary=vocabulary,
            forms=build_meaning_catalog(session),
            collections=collections,
            verbs=verbs,
            rng=rng,
            events=EventRecorder(session),
        ),
    )


type StudyServiceDep = Annotated[StudyService, Depends(get_study_service)]
