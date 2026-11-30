from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.study.enums import StudyStatus
from app.modules.study.models import StudySession, StudySessionItem


class StudyRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def lock_user(self, user_id: UUID) -> None:
        await self._session.execute(
            select(func.pg_advisory_xact_lock(func.hashtextextended(f"study_session:{user_id}", 0)))
        )

    async def abandon_active(self, user_id: UUID) -> None:
        await self._session.execute(
            update(StudySession)
            .where(StudySession.user_id == user_id, StudySession.status == StudyStatus.ACTIVE)
            .values(status=StudyStatus.ABANDONED)
        )

    async def add(self, study: StudySession, item_ids: Sequence[UUID]) -> None:
        self._session.add(study)
        await self._session.flush()
        self._session.add_all(
            StudySessionItem(session_id=study.id, position=position, user_vocabulary_item_id=item)
            for position, item in enumerate(item_ids)
        )
        await self._session.flush()

    async def add_verbs(self, study: StudySession, verb_ids: Sequence[int]) -> None:
        self._session.add(study)
        await self._session.flush()
        self._session.add_all(
            StudySessionItem(session_id=study.id, position=position, irregular_verb_id=verb)
            for position, verb in enumerate(verb_ids)
        )
        await self._session.flush()

    async def verb_slots(self, session_id: UUID) -> list[int | None]:
        rows = await self._session.scalars(
            select(StudySessionItem.irregular_verb_id)
            .where(StudySessionItem.session_id == session_id)
            .order_by(StudySessionItem.position)
        )
        return list(rows)

    async def get_active(self, user_id: UUID) -> StudySession | None:
        return await self._session.scalar(
            select(StudySession).where(
                StudySession.user_id == user_id, StudySession.status == StudyStatus.ACTIVE
            )
        )

    async def get_owned(
        self, session_id: UUID, user_id: UUID, *, for_update: bool = False
    ) -> StudySession | None:
        statement = select(StudySession).where(
            StudySession.id == session_id, StudySession.user_id == user_id
        )
        if for_update:
            statement = statement.with_for_update()
        return await self._session.scalar(statement)

    async def item_slots(self, session_id: UUID) -> list[UUID | None]:
        rows = await self._session.scalars(
            select(StudySessionItem.user_vocabulary_item_id)
            .where(StudySessionItem.session_id == session_id)
            .order_by(StudySessionItem.position)
        )
        return list(rows)

    async def claim_completion(self, study: StudySession, completed_at: datetime) -> bool:
        claimed = await self._session.scalar(
            update(StudySession)
            .where(StudySession.id == study.id, StudySession.status == StudyStatus.ACTIVE)
            .values(status=StudyStatus.COMPLETED, completed_at=completed_at)
            .returning(StudySession.id)
        )
        if claimed is not None:
            await self._session.refresh(study)
        return claimed is not None
