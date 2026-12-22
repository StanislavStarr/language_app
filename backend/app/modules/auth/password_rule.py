import string
from enum import StrEnum

from app.modules.auth.constants import PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH

ALLOWED_CHARACTERS = frozenset(string.ascii_letters + string.digits + string.punctuation)
SPECIAL_CHARACTERS = frozenset(string.punctuation)


class PasswordRequirement(StrEnum):
    MIN_LENGTH = "min_length"
    MAX_LENGTH = "max_length"
    ALLOWED_CHARACTERS = "allowed_characters"
    UPPERCASE = "uppercase"
    LOWERCASE = "lowercase"
    DIGIT = "digit"
    SPECIAL = "special"
    DIFFERENT_FROM_EMAIL = "different_from_email"


def unmet_password_requirements(password: str, email: str) -> list[PasswordRequirement]:
    checks = (
        (PasswordRequirement.MIN_LENGTH, len(password) >= PASSWORD_MIN_LENGTH),
        (PasswordRequirement.MAX_LENGTH, len(password) <= PASSWORD_MAX_LENGTH),
        (
            PasswordRequirement.ALLOWED_CHARACTERS,
            all(character in ALLOWED_CHARACTERS for character in password),
        ),
        (PasswordRequirement.UPPERCASE, any(c in string.ascii_uppercase for c in password)),
        (PasswordRequirement.LOWERCASE, any(c in string.ascii_lowercase for c in password)),
        (PasswordRequirement.DIGIT, any(c in string.digits for c in password)),
        (PasswordRequirement.SPECIAL, any(c in SPECIAL_CHARACTERS for c in password)),
        (PasswordRequirement.DIFFERENT_FROM_EMAIL, password.lower() != email.lower()),
    )
    return [requirement for requirement, met in checks if not met]
