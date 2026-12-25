from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.enrichment.request_service import (
    EnrichmentRequestCollaborators,
    EnrichmentRequestService,
)
from app.modules.enrichment.scheduler import EnrichmentScheduler
from app.modules.lexicon.content_service import build_meaning_content_service
from app.modules.lexicon.dependencies import LexiconProvidersDep
from app.modules.usage.dependencies import UsageServiceDep
from app.modules.vocabulary.enrichment_status import build_vocabulary_enrichment


def get_enrichment_scheduler() -> EnrichmentScheduler:
    return EnrichmentScheduler()


def get_enrichment_request_service(
    session: SessionDep,
    providers: LexiconProvidersDep,
    usage: UsageServiceDep,
    scheduler: Annotated[EnrichmentScheduler, Depends(get_enrichment_scheduler)],
) -> EnrichmentRequestService:
    return EnrichmentRequestService(
        session,
        EnrichmentRequestCollaborators(
            build_vocabulary_enrichment(session),
            build_meaning_content_service(session),
            usage,
            providers.ai,
            scheduler,
        ),
    )


type EnrichmentRequestServiceDep = Annotated[
    EnrichmentRequestService, Depends(get_enrichment_request_service)
]
