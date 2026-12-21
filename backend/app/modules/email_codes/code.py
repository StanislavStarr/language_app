import secrets

from app.core.security import keyed_digest
from app.modules.email_codes.constants import CODE_DIGITS

SALT_BYTES = 16
CODE_PURPOSE_LABEL = "email-code"


def generate_salt() -> str:
    return secrets.token_hex(SALT_BYTES)


def derive_code(signing_key: str, salt: str) -> str:
    number = int(keyed_digest(signing_key, CODE_PURPOSE_LABEL, salt), 16) % 10**CODE_DIGITS
    return str(number).zfill(CODE_DIGITS)
