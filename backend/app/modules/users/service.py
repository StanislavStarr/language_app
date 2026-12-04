from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.events.enums import EventName
from app.modules.events.recorder import EventRecorder
from app.modules.languages.service import LanguageService, build_language_service
from app.modules.users.constants import (
    DEFAULT_ANSWER_LANGUAGE,
    DEFAULT_CEFR_LEVEL,
    LEARNING_LANGUAGE_CODE,
    NATIVE_LANGUAGE_CODE,
)
from app.modules.users.models import User
from app.modules.users.repository import UserRepository
from app.modules.users.schemas import UserUpdate


class UserService:
    def __init__(
        self,
        session: AsyncSession,
        repository: UserRepository,
        language_service: LanguageService,
        events: EventRecorder,
    ) -> None:
        self._session = session
        self._repository = repository
        self._language_service = language_service
        self._events = events

    async def find_user(self, user_id: UUID) -> User | None:
        return await self._repository.find_by_id(user_id)

    async def add_new_user(self) -> User:
        native_language = await self._language_service.get_language_by_code(NATIVE_LANGUAGE_CODE)
        learning_language = await self._language_service.get_language_by_code(
            LEARNING_LANGUAGE_CODE
        )
        user = User(
            native_language_id=native_language.id,
            learning_language_id=learning_language.id,
            cefr_level=DEFAULT_CEFR_LEVEL,
            answer_language=DEFAULT_ANSWER_LANGUAGE,
        )
        await self._repository.add(user)
        return user

    async def delete_account(self, user: User) -> None:
        await self._repository.delete(user.id)
        await self._session.commit()

    async def update_profile(self, user: User, payload: UserUpdate) -> User:
        if payload.cefr_level is not None:
            user.cefr_level = payload.cefr_level
        if payload.answer_language is not None:
            user.answer_language = payload.answer_language
        onboarded_now = payload.complete_onboarding and user.onboarding_completed_at is None
        if onboarded_now:
            user.onboarding_completed_at = datetime.now(UTC)
        await self._session.commit()
        if onboarded_now:
            await self._events.record(user.id, EventName.ONBOARDING_COMPLETED)
        await self._session.refresh(user)
        return user


def build_user_service(session: AsyncSession) -> UserService:
    return UserService(
        session, UserRepository(session), build_language_service(session), EventRecorder(session)
    )
