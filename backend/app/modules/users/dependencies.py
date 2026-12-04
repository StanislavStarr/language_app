from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.events.dependencies import EventRecorderDep
from app.modules.languages.dependencies import LanguageServiceDep
from app.modules.users.repository import UserRepository
from app.modules.users.service import UserService


def get_user_service(
    session: SessionDep, language_service: LanguageServiceDep, events: EventRecorderDep
) -> UserService:
    return UserService(session, UserRepository(session), language_service, events)


type UserServiceDep = Annotated[UserService, Depends(get_user_service)]
