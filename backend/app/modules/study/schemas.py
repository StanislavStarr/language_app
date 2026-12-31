from datetime import datetime
from typing import Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.modules.irregular_verbs.schemas import IrregularVerbResponse
from app.modules.study.constants import (
    DEFAULT_SESSION_SIZE,
    MAX_ATTEMPTS,
    MAX_SESSION_SIZE,
    MIN_SESSION_SIZE,
)
from app.modules.study.enums import StudyKind, StudyMode, StudyStage, StudyStatus
from app.modules.study.mechanics import MECHANIC_POOL


class StageState(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_index: int = Field(default=0, ge=0, lt=MAX_SESSION_SIZE)
    attempts: int = Field(default=0, ge=0, le=MAX_ATTEMPTS)
    matched_item_ids: list[UUID] = Field(default_factory=list, max_length=MAX_SESSION_SIZE)

    @field_validator("matched_item_ids")
    @classmethod
    def matched_ids_are_distinct(cls, value: list[UUID]) -> list[UUID]:
        if len(set(value)) != len(value):
            message = "matched_item_ids must be distinct"
            raise ValueError(message)
        return value


class StudySessionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: StudyKind = StudyKind.VOCABULARY
    collection_id: UUID | None = None
    size: int = Field(default=DEFAULT_SESSION_SIZE, ge=MIN_SESSION_SIZE, le=MAX_SESSION_SIZE)
    mode: StudyMode = StudyMode.RANDOM
    item_ids: list[UUID] | None = Field(default=None, max_length=MAX_SESSION_SIZE)
    mechanics: list[StudyStage] | None = Field(default=None, max_length=len(MECHANIC_POOL))

    @model_validator(mode="after")
    def mechanics_are_chosen_from_the_pool(self) -> Self:
        if self.mechanics is None:
            return self
        allowed = {mechanic.stage for mechanic in MECHANIC_POOL}
        if self.kind is not StudyKind.VOCABULARY or not set(self.mechanics) <= allowed:
            message = "mechanics are only for word sessions and come from the mechanic pool"
            raise ValueError(message)
        if len(set(self.mechanics)) != len(self.mechanics):
            message = "mechanics must be distinct"
            raise ValueError(message)
        return self

    @model_validator(mode="after")
    def item_ids_match_the_mode(self) -> Self:
        if self.kind is StudyKind.IRREGULAR_VERBS:
            if (
                self.collection_id is not None
                or self.item_ids is not None
                or self.mode is not StudyMode.RANDOM
            ):
                message = "irregular verb sessions only take a size"
                raise ValueError(message)
            return self
        if self.mode is StudyMode.RANDOM:
            if self.item_ids is not None:
                message = "item_ids are only for the manual mode"
                raise ValueError(message)
            return self
        if self.item_ids is None or len(set(self.item_ids)) != len(self.item_ids):
            message = "the manual mode needs a list of distinct item_ids"
            raise ValueError(message)
        return self


class StudyProgressUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_stage: StudyStage
    stage_state: StageState


class GapSentenceResponse(BaseModel):
    text: str
    answer: str


class StudyItemResponse(BaseModel):
    id: UUID
    position: int
    text: str
    is_phrase: bool
    ipa: str | None
    audio_url: str | None
    translation: str
    definition: str | None
    example: str | None
    sentence: GapSentenceResponse | None


class StudySessionResponse(BaseModel):
    id: UUID
    kind: StudyKind
    status: StudyStatus
    collection_id: UUID | None
    current_stage: StudyStage
    stages: list[StudyStage]
    stage_state: StageState
    started_at: datetime
    completed_at: datetime | None
    items: list[StudyItemResponse]
    matching_order: list[UUID]
    verbs: list[IrregularVerbResponse]


class StudyProgressResponse(BaseModel):
    current_stage: StudyStage
    stage_state: StageState


class StudyCompletionResponse(BaseModel):
    id: UUID
    status: StudyStatus
    completed_at: datetime
    studied_count: int
