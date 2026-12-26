from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import Boolean, func, literal_column, select, tuple_, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.collections.membership import item_ids_in_collection
from app.modules.lexicon.study_readiness import defined_content_ids, translated_meaning_ids
from app.modules.vocabulary.cursor import VocabularyCursor
from app.modules.vocabulary.enums import EnrichmentStatus, SourceType
from app.modules.vocabulary.models import UserVocabularyItem
from app.modules.vocabulary.study_candidate import StudyCandidate

STUDYABLE_STATUSES = (EnrichmentStatus.READY, EnrichmentStatus.PARTIAL)
STUDY_ORDER = (
    UserVocabularyItem.study_count,
    UserVocabularyItem.last_studied_at.asc().nulls_first(),
    UserVocabularyItem.id,
)


@dataclass(frozen=True, slots=True)
class NewVocabularyItem:
    user_id: UUID
    meaning_id: int
    source_type: SourceType
    source_context: str | None
    context_translation: str | None
    book_id: UUID | None = None
    paragraph_id: int | None = None


@dataclass(frozen=True, slots=True)
class VocabularyFilter:
    collection_id: UUID | None


class VocabularyRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, new: NewVocabularyItem) -> tuple[UserVocabularyItem, bool]:
        statement = (
            insert(UserVocabularyItem)
            .values(
                user_id=new.user_id,
                meaning_id=new.meaning_id,
                source_type=new.source_type,
                book_id=new.book_id,
                paragraph_id=new.paragraph_id,
                source_context=new.source_context,
                context_translation=new.context_translation,
                enrichment_status=EnrichmentStatus.PENDING,
            )
            .on_conflict_do_update(
                index_elements=[UserVocabularyItem.user_id, UserVocabularyItem.meaning_id],
                set_={"user_id": new.user_id},
            )
            .returning(
                UserVocabularyItem.id, literal_column("(xmax = 0)", Boolean).label("created")
            )
        )
        result = await self._session.execute(statement)
        item_id, created = result.one()
        item = await self._session.get_one(UserVocabularyItem, item_id)
        return item, bool(created)

    async def get(self, item_id: UUID) -> UserVocabularyItem | None:
        return await self._session.get(UserVocabularyItem, item_id)

    async def get_owned(self, item_id: UUID, user_id: UUID) -> UserVocabularyItem | None:
        return await self._session.scalar(
            select(UserVocabularyItem).where(
                UserVocabularyItem.id == item_id, UserVocabularyItem.user_id == user_id
            )
        )

    async def get_owned_for_update(self, item_id: UUID, user_id: UUID) -> UserVocabularyItem | None:
        return await self._session.scalar(
            select(UserVocabularyItem)
            .where(UserVocabularyItem.id == item_id, UserVocabularyItem.user_id == user_id)
            .with_for_update()
        )

    async def set_enrichment_status(self, item_id: UUID, status: EnrichmentStatus) -> None:
        await self._session.execute(
            update(UserVocabularyItem)
            .where(UserVocabularyItem.id == item_id)
            .values(enrichment_status=status, updated_at=func.now())
        )

    async def page(
        self,
        user_id: UUID,
        filters: VocabularyFilter,
        after: VocabularyCursor | None,
        limit: int,
    ) -> list[UserVocabularyItem]:
        statement = select(UserVocabularyItem).where(UserVocabularyItem.user_id == user_id)
        if filters.collection_id is not None:
            statement = statement.where(
                UserVocabularyItem.id.in_(item_ids_in_collection(filters.collection_id))
            )
        if after is not None:
            statement = statement.where(
                tuple_(UserVocabularyItem.created_at, UserVocabularyItem.id)
                < tuple_(after.created_at, after.item_id)
            )
        statement = statement.order_by(
            UserVocabularyItem.created_at.desc(), UserVocabularyItem.id.desc()
        ).limit(limit)
        return list(await self._session.scalars(statement))

    async def delete(self, item: UserVocabularyItem) -> None:
        await self._session.delete(item)

    async def saved_meaning_ids(self, user_id: UUID, meaning_ids: Sequence[int]) -> set[int]:
        rows = await self._session.scalars(
            select(UserVocabularyItem.meaning_id).where(
                UserVocabularyItem.user_id == user_id,
                UserVocabularyItem.meaning_id.in_(meaning_ids),
            )
        )
        return set(rows)

    async def study_candidates(
        self,
        user_id: UUID,
        native_language_id: int,
        collection_id: UUID | None,
        item_ids: Sequence[UUID] | None,
        limit: int,
    ) -> list[StudyCandidate]:
        statement = select(UserVocabularyItem.id, UserVocabularyItem.study_count).where(
            UserVocabularyItem.user_id == user_id,
            UserVocabularyItem.enrichment_status.in_(STUDYABLE_STATUSES),
            UserVocabularyItem.meaning_content_id.in_(defined_content_ids()),
            UserVocabularyItem.meaning_id.in_(translated_meaning_ids(native_language_id)),
        )
        if collection_id is not None:
            statement = statement.where(
                UserVocabularyItem.id.in_(item_ids_in_collection(collection_id))
            )
        if item_ids is not None:
            statement = statement.where(UserVocabularyItem.id.in_(item_ids))
        rows = await self._session.execute(statement.order_by(*STUDY_ORDER).limit(limit))
        return [StudyCandidate(item_id, count) for item_id, count in rows]

    async def statuses_of(
        self, user_id: UUID, item_ids: Sequence[UUID]
    ) -> list[tuple[UUID, EnrichmentStatus]]:
        rows = await self._session.execute(
            select(UserVocabularyItem.id, UserVocabularyItem.enrichment_status).where(
                UserVocabularyItem.user_id == user_id, UserVocabularyItem.id.in_(item_ids)
            )
        )
        return [(item_id, status) for item_id, status in rows]

    async def study_order_ids(
        self, user_id: UUID, collection_id: UUID | None, limit: int
    ) -> list[UUID]:
        statement = select(UserVocabularyItem.id).where(UserVocabularyItem.user_id == user_id)
        if collection_id is not None:
            statement = statement.where(
                UserVocabularyItem.id.in_(item_ids_in_collection(collection_id))
            )
        rows = await self._session.scalars(statement.order_by(*STUDY_ORDER).limit(limit))
        return list(rows)

    async def count_owned(self, user_id: UUID) -> int:
        total = await self._session.scalar(
            select(func.count())
            .select_from(UserVocabularyItem)
            .where(UserVocabularyItem.user_id == user_id)
        )
        return total or 0

    async def list_owned(self, user_id: UUID, item_ids: Sequence[UUID]) -> list[UserVocabularyItem]:
        if not item_ids:
            return []
        rows = await self._session.scalars(
            select(UserVocabularyItem).where(
                UserVocabularyItem.user_id == user_id, UserVocabularyItem.id.in_(item_ids)
            )
        )
        return list(rows)

    async def record_study(
        self, user_id: UUID, item_ids: Sequence[UUID], studied_at: datetime
    ) -> None:
        if not item_ids:
            return
        await self._session.execute(
            update(UserVocabularyItem)
            .where(UserVocabularyItem.user_id == user_id, UserVocabularyItem.id.in_(item_ids))
            .values(study_count=UserVocabularyItem.study_count + 1, last_studied_at=studied_at)
        )
