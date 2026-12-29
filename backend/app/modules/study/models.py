from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import BigInteger, ForeignKey, Index, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, string_enum
from app.modules.study.enums import StudyKind, StudyStage, StudyStatus


class StudySession(Base):
    __tablename__ = "study_session"
    __table_args__ = (
        Index(
            "uq_study_session_user_id_active",
            "user_id",
            unique=True,
            postgresql_where=text("status = 'active'"),
        ),
        Index(
            "ix_study_session_collection_id",
            "collection_id",
            postgresql_where=text("collection_id IS NOT NULL"),
        ),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"))
    collection_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("collection.id", ondelete="SET NULL")
    )
    kind: Mapped[StudyKind] = mapped_column(string_enum(StudyKind, "study_kind", 16))
    status: Mapped[StudyStatus] = mapped_column(
        string_enum(StudyStatus, "study_status", 16), default=StudyStatus.ACTIVE
    )
    current_stage: Mapped[StudyStage] = mapped_column(
        string_enum(StudyStage, "study_stage", 16), default=StudyStage.INTRODUCTION
    )
    stage_state: Mapped[dict[str, object]] = mapped_column(
        JSONB, default=dict, server_default=text("'{}'::jsonb")
    )
    stages: Mapped[list[str] | None] = mapped_column(JSONB)
    started_at: Mapped[datetime] = mapped_column(server_default=text("now()"))
    completed_at: Mapped[datetime | None]


class StudySessionItem(Base):
    __tablename__ = "study_session_item"
    __table_args__ = (
        Index(
            "ix_study_session_item_user_vocabulary_item_id",
            "user_vocabulary_item_id",
            postgresql_where=text("user_vocabulary_item_id IS NOT NULL"),
        ),
    )

    session_id: Mapped[UUID] = mapped_column(
        ForeignKey("study_session.id", ondelete="CASCADE"), primary_key=True
    )
    position: Mapped[int] = mapped_column(primary_key=True)
    user_vocabulary_item_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("user_vocabulary_item.id", ondelete="SET NULL")
    )
    irregular_verb_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("irregular_verb.id", ondelete="SET NULL")
    )
