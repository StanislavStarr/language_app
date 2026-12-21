from dataclasses import dataclass
from datetime import datetime, timedelta
from uuid import UUID, uuid4

from app.core.clock import Clock
from app.core.config import Settings
from app.core.security import (
    TokenExpiredError,
    TokenInvalidError,
    decode_access_token,
    generate_refresh_token,
    hash_refresh_token,
    issue_access_token,
)
from app.modules.auth.constants import REFRESH_REPLAY_GRACE
from app.modules.auth.exceptions import ExpiredAccessTokenError, InvalidAccessTokenError
from app.modules.auth.models import AuthSession
from app.modules.auth.session_repository import AuthSessionRepository


@dataclass(frozen=True, slots=True)
class TokenPair:
    access_token: str
    refresh_token: str


class SessionService:
    def __init__(self, repository: AuthSessionRepository, settings: Settings, clock: Clock) -> None:
        self._repository = repository
        self._settings = settings
        self._clock = clock

    async def open(self, user_id: UUID) -> TokenPair:
        now = self._clock()
        await self._repository.delete_expired_for_user(user_id, now)
        return await self._issue(user_id, uuid4(), now)

    async def rotate(self, refresh_token: str) -> TokenPair | None:
        now = self._clock()
        current = await self._repository.find_by_token_hash_for_update(
            hash_refresh_token(refresh_token)
        )
        if current is None or current.revoked_at is not None or current.expires_at <= now:
            return None
        await self._repository.delete_expired_for_user(current.user_id, now)
        if current.rotated_at is None:
            current.rotated_at = now
        elif now - current.rotated_at > REFRESH_REPLAY_GRACE:
            await self._repository.revoke_family(current.family_id, now)
            return None
        current.last_used_at = now
        return await self._issue(current.user_id, current.family_id, now)

    async def revoke(self, refresh_token: str) -> None:
        current = await self._repository.find_by_token_hash(hash_refresh_token(refresh_token))
        if current is not None:
            await self._repository.revoke_family(current.family_id, self._clock())

    async def revoke_all(self, user_id: UUID) -> None:
        await self._repository.revoke_all_for_user(user_id, self._clock())

    def user_id_of_access_token(self, access_token: str) -> UUID:
        try:
            return decode_access_token(access_token, self._settings.jwt_secret.get_secret_value())
        except TokenExpiredError as error:
            raise ExpiredAccessTokenError from error
        except TokenInvalidError as error:
            raise InvalidAccessTokenError from error

    async def _issue(self, user_id: UUID, family_id: UUID, now: datetime) -> TokenPair:
        refresh_token = generate_refresh_token()
        await self._repository.add(
            AuthSession(
                user_id=user_id,
                family_id=family_id,
                token_hash=hash_refresh_token(refresh_token),
                last_used_at=now,
                expires_at=now + timedelta(days=self._settings.refresh_token_ttl_days),
            )
        )
        access_token = issue_access_token(
            user_id,
            self._settings.jwt_secret.get_secret_value(),
            timedelta(minutes=self._settings.access_token_ttl_minutes),
        )
        return TokenPair(access_token, refresh_token)
