from uuid import UUID

from app.modules.events.models import ProductEvent
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

EVENTS_URL = "/api/v1/events"


async def recorded(
    session: AsyncSession, user_id: UUID
) -> list[tuple[str, dict[str, str | int | bool]]]:
    rows = await session.scalars(
        select(ProductEvent)
        .where(ProductEvent.user_id == user_id)
        .order_by(ProductEvent.created_at)
    )
    return [(row.name, row.payload) for row in rows]


async def send(client: AsyncClient, headers: dict[str, str], *events: dict[str, object]) -> int:
    response = await client.post(EVENTS_URL, json={"events": list(events)}, headers=headers)
    return response.status_code
