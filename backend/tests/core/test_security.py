from datetime import timedelta
from uuid import uuid4

import pytest
from app.core.security import (
    TokenExpiredError,
    TokenInvalidError,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    issue_access_token,
    keyed_digest,
    verify_password,
)

SIGNING_KEY = "k" * 32


async def test_verify_password_accepts_the_matching_password() -> None:
    assert await verify_password("Correct-Pass-1", await hash_password("Correct-Pass-1"))


async def test_verify_password_rejects_another_password() -> None:
    assert not await verify_password("Other-Pass-1", await hash_password("Correct-Pass-1"))


async def test_verify_password_rejects_a_malformed_hash() -> None:
    assert not await verify_password("Correct-Pass-1", "not-a-hash")


async def test_password_hash_is_argon2id_with_a_random_salt() -> None:
    first = await hash_password("Correct-Pass-1")
    second = await hash_password("Correct-Pass-1")

    assert first.startswith("$argon2id$")
    assert first != second
    assert "Correct-Pass-1" not in first


def test_refresh_tokens_are_random_and_long() -> None:
    first = generate_refresh_token()

    assert first != generate_refresh_token()
    assert len(first) >= 43


def test_refresh_token_hash_is_stable_and_hides_the_token() -> None:
    token = generate_refresh_token()

    assert hash_refresh_token(token) == hash_refresh_token(token)
    assert token not in hash_refresh_token(token)


def test_keyed_digest_depends_on_the_key_and_every_part() -> None:
    assert keyed_digest("a" * 32, "x", "y") == keyed_digest("a" * 32, "x", "y")
    assert keyed_digest("a" * 32, "x", "y") != keyed_digest("b" * 32, "x", "y")
    assert keyed_digest("a" * 32, "xy", "") != keyed_digest("a" * 32, "x", "y")


def test_access_token_round_trips_user_id() -> None:
    user_id = uuid4()

    token = issue_access_token(user_id, SIGNING_KEY, timedelta(days=1))

    assert decode_access_token(token, SIGNING_KEY) == user_id


def test_expired_access_token_is_rejected() -> None:
    token = issue_access_token(uuid4(), SIGNING_KEY, timedelta(seconds=-1))

    with pytest.raises(TokenExpiredError):
        decode_access_token(token, SIGNING_KEY)


def test_access_token_signed_with_other_key_is_rejected() -> None:
    token = issue_access_token(uuid4(), "x" * 32, timedelta(days=1))

    with pytest.raises(TokenInvalidError):
        decode_access_token(token, SIGNING_KEY)


def test_malformed_access_token_is_rejected() -> None:
    with pytest.raises(TokenInvalidError):
        decode_access_token("not-a-token", SIGNING_KEY)
