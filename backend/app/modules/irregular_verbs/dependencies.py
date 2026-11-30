from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.irregular_verbs.service import IrregularVerbService
from app.modules.lexicon.irregular_verbs import build_irregular_verb_catalog


def get_irregular_verb_service(session: SessionDep) -> IrregularVerbService:
    return IrregularVerbService(build_irregular_verb_catalog(session))


type IrregularVerbServiceDep = Annotated[IrregularVerbService, Depends(get_irregular_verb_service)]
