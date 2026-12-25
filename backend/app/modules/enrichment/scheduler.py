from uuid import UUID

from app.core.deferral import defer_logged
from app.modules.enrichment.jobs import enrich_vocabulary_item


class EnrichmentScheduler:
    async def schedule(self, item_id: UUID) -> bool:
        return await defer_logged(
            "enrichment_not_scheduled",
            item_id,
            lambda: enrich_vocabulary_item.defer_async(item_id=str(item_id)),
        )
