from typing import Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.modules.enrichment.targets import ChosenWords, NextWords
from app.modules.vocabulary.enums import EnrichmentStatus

MAX_PREPARED_ITEMS = 50


class EnrichmentRequestResponse(BaseModel):
    enrichment_status: EnrichmentStatus


class PrepareForStudy(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_ids: list[UUID] | None = Field(default=None, min_length=1, max_length=MAX_PREPARED_ITEMS)
    count: int | None = Field(default=None, ge=1, le=MAX_PREPARED_ITEMS)
    collection_id: UUID | None = None

    @property
    def target(self) -> ChosenWords | NextWords:
        if self.item_ids is not None:
            return ChosenWords(tuple(self.item_ids))
        if self.count is None:
            message = "give either item_ids or count"
            raise ValueError(message)
        return NextWords(self.count, self.collection_id)

    @model_validator(mode="after")
    def name_the_words_or_ask_for_the_next_ones(self) -> Self:
        if (self.item_ids is None) == (self.count is None):
            message = "give either item_ids or count"
            raise ValueError(message)
        if self.item_ids is not None and self.collection_id is not None:
            message = "collection_id goes with count only"
            raise ValueError(message)
        return self


class PreparedItem(BaseModel):
    id: UUID
    enrichment_status: EnrichmentStatus


class PreparedForStudy(BaseModel):
    items: list[PreparedItem]
    limit_reached: bool


class EnrichmentStatuses(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_ids: list[UUID] = Field(min_length=1, max_length=MAX_PREPARED_ITEMS)


class ItemStatuses(BaseModel):
    items: list[PreparedItem]
