from enum import StrEnum

from app.modules.users.enums import AnswerLanguage

CYRILLIC_FIRST = "Ѐ"
CYRILLIC_LAST = "ӿ"


class AnswerLanguageChoice(StrEnum):
    AUTO = "auto"
    EN_SIMPLE = "en_simple"
    RU = "ru"


def question_language(question: str) -> AnswerLanguage | None:
    cyrillic = sum(CYRILLIC_FIRST <= char <= CYRILLIC_LAST for char in question)
    latin = sum(char.isascii() and char.isalpha() for char in question)
    if cyrillic == latin:
        return None
    return AnswerLanguage.RU if cyrillic > latin else AnswerLanguage.EN_SIMPLE


def resolve_answer_language(
    question: str, choice: AnswerLanguageChoice, fallback: AnswerLanguage
) -> AnswerLanguage:
    if choice == AnswerLanguageChoice.EN_SIMPLE:
        return AnswerLanguage.EN_SIMPLE
    if choice == AnswerLanguageChoice.RU:
        return AnswerLanguage.RU
    return question_language(question) or fallback
