from app.integrations.ai.provider import AIProvider
from app.integrations.ai.tiers import AIProviders
from app.modules.users.enums import UserPlan


def provider_for_plan(providers: AIProviders, plan: UserPlan) -> AIProvider | None:
    if plan == UserPlan.PREMIUM:
        return providers.advanced
    return providers.basic
