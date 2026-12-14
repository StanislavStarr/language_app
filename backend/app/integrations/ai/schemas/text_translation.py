from pydantic import BaseModel

from app.integrations.ai.schemas.russian import CYRILLIC, FORBIDDEN_SYMBOLS

MAX_TEXT_TRANSLATION_LENGTH = 400


class TextTranslationOutput(BaseModel):
    translation: str


def check_text_translation(output: TextTranslationOutput) -> None:
    text = output.translation.strip()
    if not 1 <= len(text) <= MAX_TEXT_TRANSLATION_LENGTH:
        message = f"a translation must be 1-{MAX_TEXT_TRANSLATION_LENGTH} characters long"
        raise ValueError(message)
    if CYRILLIC.search(text) is None:
        message = "a translation must be written in Russian"
        raise ValueError(message)
    if not FORBIDDEN_SYMBOLS.isdisjoint(text):
        message = "a translation must not contain brackets"
        raise ValueError(message)
