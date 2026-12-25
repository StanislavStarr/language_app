from uuid import UUID

from app.modules.usage.ai_choice import is_premium
from app.modules.users.service import UserService


class OwnerSubscriptions:
    def __init__(self, users: UserService) -> None:
        self._users = users

    async def has_subscription(self, user_id: UUID) -> bool:
        user = await self._users.find_user(user_id)
        return user is not None and is_premium(user.plan)
