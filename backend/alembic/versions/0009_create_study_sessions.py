from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0009"
down_revision: str | None = "0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "study_session",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("collection_id", sa.Uuid(), nullable=True),
        sa.Column(
            "kind",
            sa.Enum(
                "vocabulary",
                "irregular_verbs",
                name="study_kind",
                native_enum=False,
                create_constraint=True,
                length=16,
            ),
            nullable=False,
        ),
        sa.Column(
            "status",
            sa.Enum(
                "active",
                "completed",
                "abandoned",
                name="study_status",
                native_enum=False,
                create_constraint=True,
                length=16,
            ),
            nullable=False,
        ),
        sa.Column(
            "current_stage",
            sa.Enum(
                "introduction",
                "matching",
                "sentence",
                "definition",
                name="study_stage",
                native_enum=False,
                create_constraint=True,
                length=16,
            ),
            nullable=False,
        ),
        sa.Column(
            "stage_state",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "started_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["collection_id"],
            ["collection.id"],
            name=op.f("fk_study_session_collection_id_collection"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["user.id"], name=op.f("fk_study_session_user_id_user"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_study_session")),
    )
    op.create_index(
        "uq_study_session_user_id_active",
        "study_session",
        ["user_id"],
        unique=True,
        postgresql_where=sa.text("status = 'active'"),
    )
    op.create_index(
        "ix_study_session_collection_id",
        "study_session",
        ["collection_id"],
        unique=False,
        postgresql_where=sa.text("collection_id IS NOT NULL"),
    )
    op.create_table(
        "study_session_item",
        sa.Column("session_id", sa.Uuid(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("user_vocabulary_item_id", sa.Uuid(), nullable=True),
        sa.Column("irregular_verb_id", sa.BigInteger(), nullable=True),
        sa.ForeignKeyConstraint(
            ["irregular_verb_id"],
            ["irregular_verb.id"],
            name=op.f("fk_study_session_item_irregular_verb_id_irregular_verb"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["session_id"],
            ["study_session.id"],
            name=op.f("fk_study_session_item_session_id_study_session"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_vocabulary_item_id"],
            ["user_vocabulary_item.id"],
            name=op.f("fk_study_session_item_user_vocabulary_item_id_user_vocabulary_item"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("session_id", "position", name=op.f("pk_study_session_item")),
    )
    op.create_index(
        "ix_study_session_item_user_vocabulary_item_id",
        "study_session_item",
        ["user_vocabulary_item_id"],
        unique=False,
        postgresql_where=sa.text("user_vocabulary_item_id IS NOT NULL"),
    )


def downgrade() -> None:
    op.drop_index(
        "ix_study_session_item_user_vocabulary_item_id",
        table_name="study_session_item",
        postgresql_where=sa.text("user_vocabulary_item_id IS NOT NULL"),
    )
    op.drop_table("study_session_item")
    op.drop_index(
        "ix_study_session_collection_id",
        table_name="study_session",
        postgresql_where=sa.text("collection_id IS NOT NULL"),
    )
    op.drop_index(
        "uq_study_session_user_id_active",
        table_name="study_session",
        postgresql_where=sa.text("status = 'active'"),
    )
    op.drop_table("study_session")
