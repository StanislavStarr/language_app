from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.vocabulary.enums import EnrichmentStatus
from app.modules.vocabulary.repository import VocabularyRepository


@dataclass(frozen=True, slots=True)
class EnrichmentTarget:
    item_id: UUID
    user_id: UUID
    meaning_id: int


@dataclass(frozen=True, slots=True)
class RequestedItem:
    item_id: UUID
    meaning_id: int
    status: EnrichmentStatus
    updated_at: datetime


class VocabularyEnrichment:
    def __init__(self, session: AsyncSession, repository: VocabularyRepository) -> None:
        self._session = session
        self._repository = repository

    async def lock_owned(self, item_id: UUID, user_id: UUID) -> RequestedItem | None:
        item = await self._repository.get_owned_for_update(item_id, user_id)
        if item is None:
            return None
        return RequestedItem(item.id, item.meaning_id, item.enrichment_status, item.updated_at)

    async def study_order(
        self, user_id: UUID, collection_id: UUID | None, count: int
    ) -> list[UUID]:
        return await self._repository.study_order_ids(user_id, collection_id, count)

    async def statuses(
        self, user_id: UUID, item_ids: Sequence[UUID]
    ) -> list[tuple[UUID, EnrichmentStatus]]:
        return await self._repository.statuses_of(user_id, item_ids)

    async def stage_ready(self, item_id: UUID, meaning_content_id: int) -> None:
        item = await self._repository.get(item_id)
        if item is not None:
            item.enrichment_status = EnrichmentStatus.READY
            item.meaning_content_id = meaning_content_id

    async def stage_status(self, item_id: UUID, status: EnrichmentStatus) -> None:
        await self._repository.set_enrichment_status(item_id, status)

    async def begin(self, item_id: UUID) -> EnrichmentTarget | None:
        item = await self._repository.get(item_id)
        if item is None or item.enrichment_status == EnrichmentStatus.READY:
            return None
        item.enrichment_status = EnrichmentStatus.ENRICHING
        await self._session.commit()
        return EnrichmentTarget(item.id, item.user_id, item.meaning_id)

    async def finish(
        self, item_id: UUID, status: EnrichmentStatus, meaning_content_id: int | None
    ) -> None:
        item = await self._repository.get(item_id)
        if item is None:
            return
        item.enrichment_status = status
        if meaning_content_id is not None:
            item.meaning_content_id = meaning_content_id
        await self._session.commit()


def build_vocabulary_enrichment(session: AsyncSession) -> VocabularyEnrichment:
    return VocabularyEnrichment(session, VocabularyRepository(session))
