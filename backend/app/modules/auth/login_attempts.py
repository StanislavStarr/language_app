import math

from app.core.clock import Clock
from app.core.security import keyed_digest
from app.modules.auth.attempt_repository import AuthAttemptRepository
from app.modules.auth.constants import LOGIN_ATTEMPT_LIMIT, LOGIN_ATTEMPT_WINDOW
from app.modules.auth.exceptions import TooManyAttemptsError


class LoginAttemptGuard:
    def __init__(self, repository: AuthAttemptRepository, clock: Clock, signing_key: str) -> None:
        self._repository = repository
        self._clock = clock
        self._signing_key = signing_key

    def key_for(self, email: str, client_ip: str) -> str:
        return keyed_digest(self._signing_key, email, client_ip)

    async def ensure_allowed(self, key: str) -> None:
        await self._repository.lock_key(key)
        now = self._clock()
        times = await self._repository.attempt_times_since(key, now - LOGIN_ATTEMPT_WINDOW)
        if len(times) >= LOGIN_ATTEMPT_LIMIT:
            retry_after = (times[0] + LOGIN_ATTEMPT_WINDOW - now).total_seconds()
            raise TooManyAttemptsError(max(1, math.ceil(retry_after)))

    async def record_failure(self, key: str) -> None:
        now = self._clock()
        await self._repository.delete_older_than(now - LOGIN_ATTEMPT_WINDOW)
        await self._repository.add(key, now)

    async def reset(self, key: str) -> None:
        await self._repository.delete_for_key(key)
