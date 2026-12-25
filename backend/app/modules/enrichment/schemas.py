from pydantic import BaseModel

from app.modules.vocabulary.enums import EnrichmentStatus


class EnrichmentRequestResponse(BaseModel):
    enrichment_status: EnrichmentStatus
