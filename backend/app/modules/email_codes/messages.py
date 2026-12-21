from dataclasses import dataclass

from app.integrations.email.provider import EmailMessage
from app.modules.email_codes.constants import CODE_TTL
from app.modules.email_codes.enums import EmailCodePurpose

TTL_MINUTES = int(CODE_TTL.total_seconds() // 60)


@dataclass(frozen=True, slots=True)
class CodeEmailTemplate:
    subject: str
    lead: str
    ignore_hint: str


TEMPLATES = {
    EmailCodePurpose.VERIFY_EMAIL: CodeEmailTemplate(
        subject="Код подтверждения адреса",
        lead="Ваш код для подтверждения адреса",
        ignore_hint="Если вы не регистрировались, просто проигнорируйте это письмо.",
    ),
    EmailCodePurpose.RESET_PASSWORD: CodeEmailTemplate(
        subject="Код для сброса пароля",  # noqa: RUF001
        lead="Ваш код для сброса пароля",  # noqa: RUF001
        ignore_hint="Если вы не запрашивали сброс пароля, просто проигнорируйте это письмо.",  # noqa: RUF001
    ),
}
VALIDITY_TEMPLATE = "Код действует {minutes} минут."


def build_code_message(purpose: EmailCodePurpose, recipient: str, code: str) -> EmailMessage:
    template = TEMPLATES[purpose]
    validity = VALIDITY_TEMPLATE.format(minutes=TTL_MINUTES)
    body = f"{template.lead}: {code}\n\n{validity} {template.ignore_hint}"
    return EmailMessage(recipient=recipient, subject=template.subject, body=body)
