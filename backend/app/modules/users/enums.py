from enum import StrEnum


class UserPlan(StrEnum):
    FREE = "free"
    PREMIUM = "premium"


class AnswerLanguage(StrEnum):
    EN_SIMPLE = "en_simple"
    RU = "ru"
