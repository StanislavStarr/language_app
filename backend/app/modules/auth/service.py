from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import (
    hash_password,
    spend_password_verification_time,
    verify_password,
)
from app.modules.auth.email_address import normalize_email
from app.modules.auth.enums import AuthProvider
from app.modules.auth.exceptions import (
    EmailTakenError,
    InvalidAccessTokenError,
    InvalidCredentialsError,
    InvalidRefreshTokenError,
    WeakPasswordError,
)
from app.modules.auth.login_attempts import LoginAttemptGuard
from app.modules.auth.models import AuthIdentity
from app.modules.auth.password_rule import unmet_password_requirements
from app.modules.auth.repository import AuthIdentityRepository
from app.modules.auth.session_service import SessionService, TokenPair
from app.modules.users.models import User
from app.modules.users.service import UserService


class AuthService:
    def __init__(
        self,
        session: AsyncSession,
        repository: AuthIdentityRepository,
        user_service: UserService,
        sessions: SessionService,
        attempts: LoginAttemptGuard,
    ) -> None:
        self._session = session
        self._repository = repository
        self._user_service = user_service
        self._sessions = sessions
        self._attempts = attempts

    async def register(self, email: str, password: str) -> str:
        address = normalize_email(email)
        unmet = unmet_password_requirements(password, address)
        if unmet:
            raise WeakPasswordError(unmet)
        if await self._repository.find_email_identity(address) is not None:
            raise EmailTakenError
        password_hash = await hash_password(password)
        await self._add_email_user(address, password_hash)
        await self._session.commit()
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
        tokens = await self._sessions.open(identity.user_id)
        await self._session.commit()
        return tokens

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
        user = await self._user_service.find_user(user_id)
        if user is None:
            raise InvalidAccessTokenError
        return user

    async def _add_email_user(self, address: str, password_hash: str) -> None:
        try:
            async with self._session.begin_nested():
                user = await self._user_service.add_new_user()
                await self._repository.add(
                    AuthIdentity(
                        user_id=user.id,
                        provider=AuthProvider.EMAIL,
                        external_id=address,
                        secret_hash=password_hash,
                    )
                )
        except IntegrityError as error:
            if await self._repository.find_email_identity(address) is None:
                raise
            raise EmailTakenError from error

    async def _password_matches(self, identity: AuthIdentity | None, password: str) -> bool:
        if identity is None or identity.secret_hash is None:
            await spend_password_verification_time(password)
            return False
        return await verify_password(password, identity.secret_hash)
