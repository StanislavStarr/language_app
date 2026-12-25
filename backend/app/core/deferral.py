from collections.abc import Awaitable, Callable
from uuid import UUID

import psycopg
import structlog
from procrastinate.exceptions import ProcrastinateException

logger = structlog.get_logger()


async def defer_logged(event: str, entity_id: UUID, defer: Callable[[], Awaitable[int]]) -> bool:
    try:
        await defer()
    except (ProcrastinateException, psycopg.Error, OSError):
        logger.error(event, entity_id=str(entity_id))
        return False
    return True
