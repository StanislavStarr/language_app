from dataclasses import dataclass
from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.clock import Clock
from app.core.security import hash_password, spend_password_verification_time, verify_password
from app.modules.auth.email_address import normalize_email
from app.modules.auth.enums import AuthProvider
from app.modules.auth.exceptions import (
    EmailNotVerifiedError,
    EmailTakenError,
    InvalidAccessTokenError,
    InvalidCodeError,
    InvalidCredentialsError,
    InvalidRefreshTokenError,
    WeakPasswordError,
)
from app.modules.auth.login_attempts import LoginAttemptGuard
from app.modules.auth.models import AuthIdentity
from app.modules.auth.password_rule import unmet_password_requirements
from app.modules.auth.repository import AuthIdentityRepository
from app.modules.auth.session_service import SessionService, TokenPair
from app.modules.email_codes.enums import EmailCodePurpose
from app.modules.email_codes.scheduler import CodeScheduler
from app.modules.email_codes.service import EmailCodeService
from app.modules.users.models import User
from app.modules.users.service import UserService


@dataclass(frozen=True, slots=True)
class AuthCollaborators:
    users: UserService
    sessions: SessionService
    attempts: LoginAttemptGuard
    codes: EmailCodeService
    code_scheduler: CodeScheduler
    clock: Clock


class AuthService:
    def __init__(
        self,
        session: AsyncSession,
        repository: AuthIdentityRepository,
        collaborators: AuthCollaborators,
    ) -> None:
        self._session = session
        self._repository = repository
        self._users = collaborators.users
        self._sessions = collaborators.sessions
        self._attempts = collaborators.attempts
        self._codes = collaborators.codes
        self._code_scheduler = collaborators.code_scheduler
        self._clock = collaborators.clock

    async def register(self, email: str, password: str) -> str:
        address = normalize_email(email)
        unmet = unmet_password_requirements(password, address)
        if unmet:
            raise WeakPasswordError(unmet)
        if await self._repository.find_email_identity(address) is not None:
            raise EmailTakenError
        password_hash = await hash_password(password)
        identity = await self._add_email_user(address, password_hash)
        code_id = await self._codes.issue(identity.user_id, address, EmailCodePurpose.VERIFY_EMAIL)
        await self._session.commit()
        await self._schedule(code_id)
        return address

    async def login(self, email: str, password: str, client_ip: str) -> TokenPair:
        address = normalize_email(email)
        key = self._attempts.key_for(address, client_ip)
        await self._attempts.ensure_allowed(key)
        identity = await self._repository.find_email_identity(address)
        matched = await self._password_matches(identity, password)
        if identity is None or not matched:
            await self._attempts.record_failure(key)
            await self._session.commit()
            raise InvalidCredentialsError
        await self._attempts.reset(key)
        if identity.verified_at is None:
            await self._reject_unverified(identity)
        tokens = await self._sessions.open(identity.user_id)
        await self._session.commit()
        return tokens

    async def verify_email(self, email: str, code: str) -> TokenPair:
        identity = await self._repository.find_email_identity(normalize_email(email))
        if identity is None or not await self._codes.consume_if_valid(
            identity.user_id, EmailCodePurpose.VERIFY_EMAIL, code
        ):
            await self._session.commit()
            raise InvalidCodeError
        identity.verified_at = identity.verified_at or self._clock()
        tokens = await self._sessions.open(identity.user_id)
        await self._session.commit()
        return tokens

    async def resend_verification_code(self, email: str) -> None:
        identity = await self._repository.find_email_identity(normalize_email(email))
        if identity is not None and identity.verified_at is None:
            await self._send_code(identity, EmailCodePurpose.VERIFY_EMAIL)

    async def request_password_reset(self, email: str) -> None:
        identity = await self._repository.find_email_identity(normalize_email(email))
        if identity is not None:
            await self._send_code(identity, EmailCodePurpose.RESET_PASSWORD)

    async def confirm_password_reset(self, email: str, code: str, new_password: str) -> None:
        address = normalize_email(email)
        unmet = unmet_password_requirements(new_password, address)
        if unmet:
            raise WeakPasswordError(unmet)
        identity = await self._repository.find_email_identity(address)
        if identity is None or not await self._codes.consume_if_valid(
            identity.user_id, EmailCodePurpose.RESET_PASSWORD, code
        ):
            await self._session.commit()
            raise InvalidCodeError
        identity.secret_hash = await hash_password(new_password)
        identity.verified_at = identity.verified_at or self._clock()
        await self._sessions.revoke_all(identity.user_id)
        await self._session.commit()

    async def refresh(self, refresh_token: str) -> TokenPair:
        tokens = await self._sessions.rotate(refresh_token)
        await self._session.commit()
        if tokens is None:
            raise InvalidRefreshTokenError
        return tokens

    async def logout(self, refresh_token: str) -> None:
        await self._sessions.revoke(refresh_token)
        await self._session.commit()

    async def authenticate(self, token: str) -> User:
        user_id = self._sessions.user_id_of_access_token(token)
        user = await self._users.find_user(user_id)
        if user is None:
            raise InvalidAccessTokenError
        return user

    async def _reject_unverified(self, identity: AuthIdentity) -> None:
        await self._send_code(identity, EmailCodePurpose.VERIFY_EMAIL)
        raise EmailNotVerifiedError

    async def _send_code(self, identity: AuthIdentity, purpose: EmailCodePurpose) -> None:
        code_id = await self._codes.issue(identity.user_id, identity.external_id, purpose)
        await self._session.commit()
        await self._schedule(code_id)

    async def _schedule(self, code_id: UUID | None) -> None:
        if code_id is not None:
            await self._code_scheduler.schedule(code_id)

    async def _add_email_user(self, address: str, password_hash: str) -> AuthIdentity:
        try:
            async with self._session.begin_nested():
                user = await self._users.add_new_user()
                identity = AuthIdentity(
                    user_id=user.id,
                    provider=AuthProvider.EMAIL,
                    external_id=address,
                    secret_hash=password_hash,
                )
                await self._repository.add(identity)
        except IntegrityError as error:
            if await self._repository.find_email_identity(address) is None:
                raise
            raise EmailTakenError from error
        return identity

    async def _password_matches(self, identity: AuthIdentity | None, password: str) -> bool:
        if identity is None or identity.secret_hash is None:
            await spend_password_verification_time(password)
            return False
        return await verify_password(password, identity.secret_hash)
