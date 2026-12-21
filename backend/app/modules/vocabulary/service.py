from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.books.constants import MAX_PHRASAL_VERB_WORDS
from app.modules.books.selection_service import BookSelecting
from app.modules.collections.schemas import CollectionRef
from app.modules.collections.service import CollectionService
from app.modules.events.enums import EventName
from app.modules.events.recorder import EventRecorder
from app.modules.lexicon.catalog import MeaningCatalog
from app.modules.lexicon.meaning_repository import MeaningDetails
from app.modules.lexicon.schemas import MeaningResponse
from app.modules.lexicon.vocabulary_text_rule import TextRule
from app.modules.users.models import User
from app.modules.vocabulary.constants import MAX_SOURCE_CONTEXT_LENGTH
from app.modules.vocabulary.cursor import VocabularyCursor
from app.modules.vocabulary.enums import SourceType
from app.modules.vocabulary.exceptions import AlreadyInVocabularyError, VocabularyItemNotFoundError
from app.modules.vocabulary.models import UserVocabularyItem
from app.modules.vocabulary.repository import (
    NewVocabularyItem,
    VocabularyFilter,
    VocabularyRepository,
)
from app.modules.vocabulary.schemas import (
    ManualVocabularyCreate,
    VocabularyContent,
    VocabularyCount,
    VocabularyCreate,
    VocabularyItemResponse,
    VocabularyLexeme,
    VocabularyListQuery,
    VocabularyPage,
    VocabularyUpdate,
)
from app.modules.vocabulary.study_candidate import StudyCandidate


class EnrichmentScheduling(Protocol):
    async def schedule(self, item_id: UUID) -> None: ...


@dataclass(frozen=True, slots=True)
class VocabularyCollaborators:
    collections: CollectionService
    catalog: MeaningCatalog
    scheduler: EnrichmentScheduling
    books: BookSelecting
    events: EventRecorder
    text_rule: TextRule


class VocabularyService:
    def __init__(
        self,
        session: AsyncSession,
        repository: VocabularyRepository,
        collaborators: VocabularyCollaborators,
    ) -> None:
        self._session = session
        self._repository = repository
        self._collections = collaborators.collections
        self._catalog = collaborators.catalog
        self._scheduler = collaborators.scheduler
        self._books = collaborators.books
        self._events = collaborators.events
        self._text_rule = collaborators.text_rule

    async def add_item(self, user: User, payload: VocabularyCreate) -> VocabularyItemResponse:
        lexeme_text = await self._catalog.require_lexeme_text(payload.meaning_id)
        if isinstance(payload, ManualVocabularyCreate):
            await self._text_rule.require_addable(lexeme_text)
        collection_ids = await self._collections.require_owned(user.id, payload.collection_ids)
        item, created = await self._repository.create(await self._new_item(user, payload))
        if not created:
            raise AlreadyInVocabularyError(item.id)
        await self._collections.join_collections(item.id, collection_ids)
        await self._session.commit()
        await self._scheduler.schedule(item.id)
        await self._events.record(user.id, EventName.WORD_ADDED, {"source": item.source_type.value})
        return (await self._responses(user, [item]))[0]

    async def _new_item(self, user: User, payload: VocabularyCreate) -> NewVocabularyItem:
        if isinstance(payload, ManualVocabularyCreate):
            return NewVocabularyItem(
                user.id,
                payload.meaning_id,
                SourceType.MANUAL,
                payload.context_sentence,
                payload.context_translation,
            )
        selection = await self._books.select(
            user.id, payload, MAX_SOURCE_CONTEXT_LENGTH, MAX_PHRASAL_VERB_WORDS
        )
        await self._text_rule.require_addable(selection.text)
        return NewVocabularyItem(
            user.id,
            payload.meaning_id,
            SourceType.BOOK,
            selection.sentence,
            payload.context_translation,
            payload.book_id,
            payload.paragraph_id,
        )

    async def get_item(self, user: User, item_id: UUID) -> VocabularyItemResponse:
        item = await self._require(user, item_id)
        return (await self._responses(user, [item]))[0]

    async def count_items(self, user: User) -> VocabularyCount:
        return VocabularyCount(total=await self._repository.count_owned(user.id))

    async def list_items(self, user: User, query: VocabularyListQuery) -> VocabularyPage:
        if query.collection_id is not None:
            await self._collections.require_owned(user.id, [query.collection_id])
        after = VocabularyCursor.decode(query.cursor) if query.cursor else None
        filters = VocabularyFilter(query.collection_id)
        items = await self._repository.page(user.id, filters, after, query.limit + 1)
        shown = items[: query.limit]
        next_cursor = (
            VocabularyCursor(shown[-1].created_at, shown[-1].id).encode()
            if len(items) > query.limit
            else None
        )
        return VocabularyPage(items=await self._responses(user, shown), next_cursor=next_cursor)

    async def study_candidates(
        self,
        user: User,
        collection_id: UUID | None,
        item_ids: Sequence[UUID] | None,
        limit: int,
    ) -> list[StudyCandidate]:
        return await self._repository.study_candidates(
            user.id, user.native_language_id, collection_id, item_ids, limit
        )

    async def items_for_study(
        self, user: User, item_ids: Sequence[UUID]
    ) -> list[VocabularyItemResponse]:
        owned = {item.id: item for item in await self._repository.list_owned(user.id, item_ids)}
        ordered = [owned[item_id] for item_id in item_ids if item_id in owned]
        return await self._responses(user, ordered)

    async def record_study(
        self, user: User, item_ids: Sequence[UUID], studied_at: datetime
    ) -> None:
        await self._repository.record_study(user.id, item_ids, studied_at)

    async def update_item(
        self, user: User, item_id: UUID, payload: VocabularyUpdate
    ) -> VocabularyItemResponse:
        item = await self._require(user, item_id)
        if "personal_note" in payload.model_fields_set:
            item.personal_note = payload.personal_note
        if "context_translation" in payload.model_fields_set:
            item.context_translation = payload.context_translation
        await self._session.commit()
        return (await self._responses(user, [item]))[0]

    async def delete_item(self, user: User, item_id: UUID) -> None:
        item = await self._require(user, item_id)
        await self._repository.delete(item)
        await self._session.commit()

    async def _require(self, user: User, item_id: UUID) -> UserVocabularyItem:
        item = await self._repository.get_owned(item_id, user.id)
        if item is None:
            raise VocabularyItemNotFoundError(item_id)
        return item

    async def _responses(
        self, user: User, items: Sequence[UserVocabularyItem]
    ) -> list[VocabularyItemResponse]:
        details = await self._catalog.details(
            [item.meaning_id for item in items],
            user.native_language_id,
            [item.meaning_content_id for item in items if item.meaning_content_id is not None],
        )
        refs = await self._collections.refs_for_items([item.id for item in items])
        return [
            to_response(item, details[item.meaning_id], refs.get(item.id, [])) for item in items
        ]


def to_response(
    item: UserVocabularyItem, details: MeaningDetails, collections: list[CollectionRef]
) -> VocabularyItemResponse:
    content = details.content
    return VocabularyItemResponse(
        id=item.id,
        lexeme=VocabularyLexeme(
            id=details.lexeme.id,
            text=details.lexeme.text,
            ipa=details.lexeme.ipa,
            audio_url=details.lexeme.audio_url,
        ),
        meaning=MeaningResponse(
            id=details.meaning.id,
            part_of_speech=details.meaning.part_of_speech,
            gloss=details.meaning.gloss,
            translations=details.translations,
        ),
        content=VocabularyContent(definition=content.definition, example=content.example)
        if content
        else None,
        source_type=item.source_type,
        book_id=item.book_id,
        paragraph_id=item.paragraph_id,
        source_context=item.source_context,
        context_translation=item.context_translation,
        personal_note=item.personal_note,
        enrichment_status=item.enrichment_status,
        study_count=item.study_count,
        collections=collections,
        created_at=item.created_at,
    )
