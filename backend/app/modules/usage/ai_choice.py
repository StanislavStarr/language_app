from app.integrations.ai.provider import AIProvider
from app.integrations.ai.tiers import AIProviders
from app.modules.usage.enums import UsageKind
from app.modules.usage.exceptions import PlanRequiredError
from app.modules.users.enums import UserPlan


def is_premium(plan: UserPlan) -> bool:
    return plan == UserPlan.PREMIUM


def provider_for_plan(providers: AIProviders, plan: UserPlan) -> AIProvider | None:
    if is_premium(plan):
        return providers.advanced
    return providers.basic


def enrichment_provider(providers: AIProviders) -> AIProvider | None:
    return providers.advanced


def require_premium(plan: UserPlan, kind: UsageKind) -> None:
    if not is_premium(plan):
        raise PlanRequiredError(kind)
