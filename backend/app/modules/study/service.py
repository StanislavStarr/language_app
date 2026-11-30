from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from random import Random
from typing import Protocol
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.study.constants import MAX_STUDY_CANDIDATES, MIN_SESSION_SIZE
from app.modules.study.enums import STAGE_ORDER, StudyKind, StudyMode, StudyStatus
from app.modules.study.exceptions import (
    InvalidStudyItemsError,
    InvalidStudyProgressError,
    NotEnoughWordsError,
    StudySessionNotActiveError,
    StudySessionNotFoundError,
)
from app.modules.study.models import StudySession
from app.modules.study.payload import session_response
from app.modules.study.repository import StudyRepository
from app.modules.study.schemas import (
    StudyCompletionResponse,
    StudyProgressResponse,
    StudyProgressUpdate,
    StudySessionCreate,
    StudySessionResponse,
)
from app.modules.study.selection import choose_manual, choose_random
from app.modules.users.models import User
from app.modules.vocabulary.schemas import VocabularyItemResponse
from app.modules.vocabulary.study_candidate import StudyCandidate


class StudyVocabulary(Protocol):
    async def study_candidates(
        self,
        user: User,
        collection_id: UUID | None,
        item_ids: Sequence[UUID] | None,
        limit: int,
    ) -> list[StudyCandidate]: ...

    async def items_for_study(
        self, user: User, item_ids: Sequence[UUID]
    ) -> list[VocabularyItemResponse]: ...

    async def record_study(
        self, user: User, item_ids: Sequence[UUID], studied_at: datetime
    ) -> None: ...


class StudyForms(Protocol):
    async def forms_by_meaning(self, meaning_ids: Sequence[int]) -> dict[int, list[str]]: ...


class StudyCollections(Protocol):
    async def require_owned(self, user_id: UUID, collection_ids: Sequence[UUID]) -> list[UUID]: ...


@dataclass(frozen=True, slots=True)
class StudyCollaborators:
    vocabulary: StudyVocabulary
    forms: StudyForms
    collections: StudyCollections
    rng: Random
    clock: Callable[[], datetime] = lambda: datetime.now(UTC)


class StudyService:
    def __init__(
        self, session: AsyncSession, repository: StudyRepository, collaborators: StudyCollaborators
    ) -> None:
        self._session = session
        self._repository = repository
        self._vocabulary = collaborators.vocabulary
        self._forms = collaborators.forms
        self._collections = collaborators.collections
        self._rng = collaborators.rng
        self._clock = collaborators.clock

    async def start(self, user: User, payload: StudySessionCreate) -> StudySessionResponse:
        if payload.collection_id is not None:
            await self._collections.require_owned(user.id, [payload.collection_id])
        await self._repository.lock_user(user.id)
        item_ids = await self._choose_items(user, payload)
        await self._repository.abandon_active(user.id)
        study = StudySession(
            user_id=user.id, collection_id=payload.collection_id, kind=StudyKind.VOCABULARY
        )
        await self._repository.add(study, item_ids)
        await self._session.commit()
        await self._session.refresh(study)
        return await self._response(user, study)

    async def active(self, user: User) -> StudySessionResponse:
        study = await self._repository.get_active(user.id)
        if study is None:
            raise StudySessionNotFoundError
        return await self._response(user, study)

    async def get(self, user: User, session_id: UUID) -> StudySessionResponse:
        return await self._response(user, await self._require(user, session_id))

    async def save_progress(
        self, user: User, session_id: UUID, update: StudyProgressUpdate
    ) -> StudyProgressResponse:
        study = await self._require(user, session_id, for_update=True)
        if study.status is not StudyStatus.ACTIVE:
            raise StudySessionNotActiveError(study.id)
        slots = await self._repository.item_slots(study.id)
        self._check_progress(study, update, slots)
        study.current_stage = update.current_stage
        study.stage_state = update.stage_state.model_dump(mode="json")
        await self._session.commit()
        return StudyProgressResponse(
            current_stage=update.current_stage, stage_state=update.stage_state
        )

    async def complete(self, user: User, session_id: UUID) -> StudyCompletionResponse:
        study = await self._require(user, session_id, for_update=True)
        slots = await self._repository.item_slots(study.id)
        item_ids = [slot for slot in slots if slot is not None]
        if study.status is StudyStatus.ABANDONED:
            raise StudySessionNotActiveError(study.id)
        if study.status is StudyStatus.ACTIVE:
            completed_at = self._clock()
            if await self._repository.claim_completion(study, completed_at):
                await self._vocabulary.record_study(user, item_ids, completed_at)
            await self._session.commit()
        return StudyCompletionResponse(
            id=study.id,
            status=study.status,
            completed_at=study.completed_at or self._clock(),
            studied_count=len(item_ids),
        )

    async def _choose_items(self, user: User, payload: StudySessionCreate) -> list[UUID]:
        requested = payload.item_ids if payload.mode is StudyMode.MANUAL else None
        candidates = await self._vocabulary.study_candidates(
            user, payload.collection_id, requested, MAX_STUDY_CANDIDATES
        )
        if requested is None:
            chosen = choose_random(candidates, payload.size, self._rng)
        else:
            chosen = choose_manual(candidates, requested)
            missing = [item_id for item_id in requested if item_id not in chosen]
            if missing:
                raise InvalidStudyItemsError(missing)
        if len(chosen) < MIN_SESSION_SIZE:
            raise NotEnoughWordsError(len(chosen), MIN_SESSION_SIZE)
        return chosen

    def _check_progress(
        self, study: StudySession, update: StudyProgressUpdate, slots: Sequence[UUID | None]
    ) -> None:
        if STAGE_ORDER.index(update.current_stage) < STAGE_ORDER.index(study.current_stage):
            raise InvalidStudyProgressError("stage_moved_back")
        if update.stage_state.item_index >= len(slots):
            raise InvalidStudyProgressError("item_index_out_of_range")
        known = {slot for slot in slots if slot is not None}
        if not set(update.stage_state.matched_item_ids) <= known:
            raise InvalidStudyProgressError("unknown_matched_item")

    async def _require(
        self, user: User, session_id: UUID, *, for_update: bool = False
    ) -> StudySession:
        study = await self._repository.get_owned(session_id, user.id, for_update=for_update)
        if study is None:
            raise StudySessionNotFoundError
        return study

    async def _response(self, user: User, study: StudySession) -> StudySessionResponse:
        slots = await self._repository.item_slots(study.id)
        item_ids = [slot for slot in slots if slot is not None]
        items = await self._vocabulary.items_for_study(user, item_ids)
        forms = await self._forms.forms_by_meaning([item.meaning.id for item in items])
        return session_response(study, slots, items, forms)
