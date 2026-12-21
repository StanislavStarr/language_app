from uuid import UUID

import pytest
from app.core.clock import utc_now
from app.core.config import Settings
from app.modules.auth.attempt_repository import AuthAttemptRepository
from app.modules.auth.exceptions import EmailTakenError
from app.modules.auth.login_attempts import LoginAttemptGuard
from app.modules.auth.models import AuthIdentity
from app.modules.auth.repository import AuthIdentityRepository
from app.modules.auth.service import AuthCollaborators, AuthService
from app.modules.auth.session_repository import AuthSessionRepository
from app.modules.auth.session_service import SessionService
from app.modules.email_codes.repository import EmailCodeRepository
from app.modules.email_codes.service import EmailCodeService
from app.modules.events.recorder import EventRecorder
from app.modules.languages.repository import LanguageRepository
from app.modules.languages.service import LanguageService
from app.modules.users.repository import UserRepository
from app.modules.users.service import UserService
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import VALID_PASSWORD


class RecordingCodeScheduler:
    async def schedule(self, code_id: UUID) -> None:
        self.scheduled.append(code_id)

    def __init__(self) -> None:
        self.scheduled: list[UUID] = []


class RepositoryMissingExistingIdentityOnce(AuthIdentityRepository):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session)
        self._first_lookup = True

    async def find_email_identity(self, email: str) -> AuthIdentity | None:
        if self._first_lookup:
            self._first_lookup = False
            return None
        return await super().find_email_identity(email)


def build_service(session: AsyncSession, repository: AuthIdentityRepository) -> AuthService:
    settings = Settings()
    users = UserService(
        session,
        UserRepository(session),
        LanguageService(LanguageRepository(session)),
        EventRecorder(session),
    )
    signing_key = settings.jwt_secret.get_secret_value()
    collaborators = AuthCollaborators(
        users=users,
        sessions=SessionService(AuthSessionRepository(session), settings, utc_now),
        attempts=LoginAttemptGuard(AuthAttemptRepository(session), utc_now, signing_key),
        codes=EmailCodeService(EmailCodeRepository(session), utc_now, signing_key),
        code_scheduler=RecordingCodeScheduler(),
        clock=utc_now,
    )
    return AuthService(session, repository, collaborators)


async def test_concurrent_registration_of_one_address_resolves_to_a_conflict(
    db_session: AsyncSession,
) -> None:
    address = "reader@example.com"
    await build_service(db_session, AuthIdentityRepository(db_session)).register(
        address, VALID_PASSWORD
    )
    racing = build_service(db_session, RepositoryMissingExistingIdentityOnce(db_session))

    with pytest.raises(EmailTakenError):
        await racing.register(address, VALID_PASSWORD)

    assert await db_session.scalar(select(func.count()).select_from(AuthIdentity)) == 1
