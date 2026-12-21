import asyncio
import hashlib
import hmac
import secrets
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

JWT_ALGORITHM = "HS256"
REFRESH_TOKEN_BYTES = 32
ARGON2_MEMORY_KIB = 19 * 1024
ARGON2_TIME_COST = 2
ARGON2_PARALLELISM = 1
PASSWORD_HASHING_WORKERS = 2

_password_hasher = PasswordHasher(
    time_cost=ARGON2_TIME_COST, memory_cost=ARGON2_MEMORY_KIB, parallelism=ARGON2_PARALLELISM
)
_password_workers = ThreadPoolExecutor(
    max_workers=PASSWORD_HASHING_WORKERS, thread_name_prefix="password-hashing"
)
_decoy_password_hash = _password_hasher.hash(secrets.token_urlsafe(REFRESH_TOKEN_BYTES))


class TokenExpiredError(Exception):
    pass


class TokenInvalidError(Exception):
    pass


async def hash_password(password: str) -> str:
    return await asyncio.get_running_loop().run_in_executor(
        _password_workers, _password_hasher.hash, password
    )


def _matches(password: str, password_hash: str) -> bool:
    try:
        return _password_hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


async def verify_password(password: str, password_hash: str) -> bool:
    return await asyncio.get_running_loop().run_in_executor(
        _password_workers, _matches, password, password_hash
    )


async def spend_password_verification_time(password: str) -> None:
    await verify_password(password, _decoy_password_hash)


def generate_refresh_token() -> str:
    return secrets.token_urlsafe(REFRESH_TOKEN_BYTES)


def hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def keyed_digest(key: str, *parts: str) -> str:
    return hmac.new(key.encode(), "\x1f".join(parts).encode(), hashlib.sha256).hexdigest()


def issue_access_token(user_id: UUID, signing_key: str, ttl: timedelta) -> str:
    issued_at = datetime.now(UTC)
    claims = {"sub": str(user_id), "iat": issued_at, "exp": issued_at + ttl}
    return jwt.encode(claims, signing_key, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str, signing_key: str) -> UUID:
    try:
        claims = jwt.decode(
            token, signing_key, algorithms=[JWT_ALGORITHM], options={"require": ["sub", "exp"]}
        )
        return UUID(claims["sub"])
    except jwt.ExpiredSignatureError as error:
        raise TokenExpiredError from error
    except (jwt.InvalidTokenError, ValueError) as error:
        raise TokenInvalidError from error
