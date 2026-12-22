import pytest
from app.modules.auth.password_rule import PasswordRequirement, unmet_password_requirements

EMAIL = "reader@example.com"


def test_a_password_that_meets_every_rule_has_nothing_unmet() -> None:
    assert unmet_password_requirements("Valid-Pass-1", EMAIL) == []


def test_a_password_without_a_digit_is_rejected() -> None:
    assert unmet_password_requirements("Valid-Password", EMAIL) == [PasswordRequirement.DIGIT]


@pytest.mark.parametrize(
    ("password", "unmet"),
    [
        ("Ab-1234", [PasswordRequirement.MIN_LENGTH]),
        ("Ab-12345", []),
        ("Ab-1" + "x" * 124, []),
        ("Ab-1" + "x" * 125, [PasswordRequirement.MAX_LENGTH]),
        ("valid-pass-1", [PasswordRequirement.UPPERCASE]),
        ("VALID-PASS-1", [PasswordRequirement.LOWERCASE]),
        ("ValidPass12", [PasswordRequirement.SPECIAL]),
        ("Valid Pass-1", [PasswordRequirement.ALLOWED_CHARACTERS]),
        ("Валид-Pass-1", [PasswordRequirement.ALLOWED_CHARACTERS]),
        ("Valid-Pass-1\n", [PasswordRequirement.ALLOWED_CHARACTERS]),
        ("ValidPass", [PasswordRequirement.DIGIT, PasswordRequirement.SPECIAL]),
        (
            "password",
            [PasswordRequirement.UPPERCASE, PasswordRequirement.DIGIT, PasswordRequirement.SPECIAL],
        ),
        (
            "",
            [
                PasswordRequirement.MIN_LENGTH,
                PasswordRequirement.UPPERCASE,
                PasswordRequirement.LOWERCASE,
                PasswordRequirement.DIGIT,
                PasswordRequirement.SPECIAL,
            ],
        ),
    ],
)
def test_unmet_requirements_are_listed(password: str, unmet: list[PasswordRequirement]) -> None:
    assert unmet_password_requirements(password, EMAIL) == unmet


def test_a_password_equal_to_the_address_is_rejected_regardless_of_case() -> None:
    unmet = unmet_password_requirements("Reader1@Example.com", "reader1@example.com")

    assert unmet == [PasswordRequirement.DIFFERENT_FROM_EMAIL]
