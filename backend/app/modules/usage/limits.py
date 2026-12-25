from app.core.config import Settings
from app.modules.usage.enums import UsageKind
from app.modules.users.enums import UserPlan

type LimitTable = dict[tuple[UsageKind, UserPlan], int]


def daily_limits(settings: Settings) -> LimitTable:
    return {
        (UsageKind.AI_LOOKUP, UserPlan.FREE): settings.daily_limit_ai_lookup_free,
        (UsageKind.AI_LOOKUP, UserPlan.PREMIUM): settings.daily_limit_ai_lookup_premium,
        (UsageKind.ENRICHMENT, UserPlan.FREE): settings.daily_limit_enrichment_free,
        (UsageKind.ENRICHMENT, UserPlan.PREMIUM): settings.daily_limit_enrichment_premium,
        (UsageKind.TEXT_TRANSLATION, UserPlan.FREE): settings.daily_limit_text_translation_free,
        (UsageKind.TEXT_TRANSLATION, UserPlan.PREMIUM): (
            settings.daily_limit_text_translation_premium
        ),
        (UsageKind.BOOK_QUESTION, UserPlan.FREE): settings.daily_limit_book_question_free,
        (UsageKind.BOOK_QUESTION, UserPlan.PREMIUM): settings.daily_limit_book_question_premium,
        (UsageKind.BOOK_UPLOAD, UserPlan.FREE): settings.daily_limit_book_upload,
        (UsageKind.BOOK_UPLOAD, UserPlan.PREMIUM): settings.daily_limit_book_upload,
    }
