from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Protocol
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.ai.tiers import AIProviders
from app.modules.lexicon.content_service import MeaningContentService
from app.modules.lexicon.exceptions import AiTemporarilyUnavailableError
from app.modules.usage.ai_choice import provider_for_plan
from app.modules.usage.enums import UsageKind
from app.modules.usage.exceptions import PlanRequiredError, UsageLimitExceededError
from app.modules.usage.service import UsageService
from app.modules.users.models import User
from app.modules.vocabulary.enrichment_status import RequestedItem, VocabularyEnrichment
from app.modules.vocabulary.enums import EnrichmentStatus
from app.modules.vocabulary.exceptions import VocabularyItemNotFoundError

ENRICHMENT_STALE_AFTER = timedelta(minutes=10)


def utc_now() -> datetime:
    return datetime.now(UTC)


class EnrichmentScheduling(Protocol):
    async def schedule(self, item_id: UUID) -> bool: ...


@dataclass(frozen=True, slots=True)
class EnrichmentRequestCollaborators:
    vocabulary: VocabularyEnrichment
    content: MeaningContentService
    usage: UsageService
    providers: AIProviders
    scheduler: EnrichmentScheduling


class EnrichmentRequestService:
    def __init__(
        self,
        session: AsyncSession,
        collaborators: EnrichmentRequestCollaborators,
        now: Callable[[], datetime] = utc_now,
    ) -> None:
        self._session = session
        self._vocabulary = collaborators.vocabulary
        self._content = collaborators.content
        self._usage = collaborators.usage
        self._providers = collaborators.providers
        self._scheduler = collaborators.scheduler
        self._now = now

    async def request(self, user: User, item_id: UUID) -> EnrichmentStatus:
        item = await self._vocabulary.lock_owned(item_id, user.id)
        if item is None:
            raise VocabularyItemNotFoundError(item_id)
        if self._in_progress(item):
            await self._session.rollback()
            return item.status
        content_id = await self._content.ready_content_id(item.meaning_id, user.cefr_level)
        translated = await self._content.has_translation(item.meaning_id, user.native_language_id)
        if content_id is not None and translated:
            await self._vocabulary.stage_ready(item.item_id, content_id)
            await self._session.commit()
            return EnrichmentStatus.READY
        await self._start(user, item)
        return EnrichmentStatus.ENRICHING

    def _status_before(self, item: RequestedItem) -> EnrichmentStatus:
        if item.status == EnrichmentStatus.ENRICHING:
            return EnrichmentStatus.FAILED
        return item.status

    def _in_progress(self, item: RequestedItem) -> bool:
        return (
            item.status == EnrichmentStatus.ENRICHING
            and self._now() - item.updated_at < ENRICHMENT_STALE_AFTER
        )

    async def _start(self, user: User, item: RequestedItem) -> None:
        if provider_for_plan(self._providers, user.plan) is None:
            await self._session.rollback()
            raise AiTemporarilyUnavailableError
        await self._vocabulary.stage_status(item.item_id, EnrichmentStatus.ENRICHING)
        try:
            await self._usage.consume(user.id, user.plan, UsageKind.ENRICHMENT)
        except (UsageLimitExceededError, PlanRequiredError):
            await self._session.rollback()
            raise
        if not await self._scheduler.schedule(item.item_id):
            await self._vocabulary.stage_status(item.item_id, self._status_before(item))
            await self._session.commit()
            raise AiTemporarilyUnavailableError
