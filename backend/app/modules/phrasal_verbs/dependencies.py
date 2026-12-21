from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.lexicon.phrasal_verbs import build_phrasal_verb_catalog
from app.modules.phrasal_verbs.service import PhrasalVerbService


def get_phrasal_verb_service(session: SessionDep) -> PhrasalVerbService:
    return PhrasalVerbService(build_phrasal_verb_catalog(session))


type PhrasalVerbServiceDep = Annotated[PhrasalVerbService, Depends(get_phrasal_verb_service)]
