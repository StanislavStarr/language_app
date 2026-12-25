from app.integrations.ai.provider import AIProvider
from app.integrations.ai.tiers import AIProviders


def same_ai_for_every_plan(ai: AIProvider | None) -> AIProviders:
    return AIProviders(basic=ai, advanced=ai)
