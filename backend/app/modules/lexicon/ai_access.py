from uuid import UUID

from app.integrations.ai.provider import AIProvider
from app.modules.usage.ai_choice import is_premium
from app.modules.usage.enums import UsageKind
from app.modules.usage.exceptions import PlanRequiredError, UsageLimitExceededError
from app.modules.usage.service import UsageService
from app.modules.users.enums import UserPlan


class AiAccess:
    def __init__(
        self, provider: AIProvider | None, usage: UsageService, user_id: UUID, plan: UserPlan
    ) -> None:
        self._provider = provider
        self._usage = usage
        self._user_id = user_id
        self._plan = plan
        self._granted: bool | None = None
        self.limit_exceeded = False

    async def provider(self) -> AIProvider | None:
        if self._provider is None:
            return None
        if self._granted is None:
            try:
                await self._usage.consume(self._user_id, self._plan, UsageKind.AI_LOOKUP)
                self._granted = True
            except (UsageLimitExceededError, PlanRequiredError):
                self._granted = False
                self.limit_exceeded = True
        return self._provider if self._granted else None

    async def premium_provider(self) -> AIProvider | None:
        if not is_premium(self._plan):
            return None
        return await self.provider()
