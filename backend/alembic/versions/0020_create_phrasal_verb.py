from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0020"
down_revision: str | None = "0019"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "phrasal_verb",
        sa.Column("id", sa.BigInteger(), nullable=False),
        sa.Column("lexeme_id", sa.BigInteger(), nullable=False),
        sa.Column("base_verb", sa.String(), nullable=False),
        sa.Column("particle", sa.String(), nullable=False),
        sa.Column("frequency_rank", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "frequency_rank > 0", name=op.f("ck_phrasal_verb_frequency_rank_positive")
        ),
        sa.ForeignKeyConstraint(
            ["lexeme_id"],
            ["lexeme.id"],
            name=op.f("fk_phrasal_verb_lexeme_id_lexeme"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_phrasal_verb")),
        sa.UniqueConstraint("lexeme_id", name=op.f("uq_phrasal_verb_lexeme_id")),
    )


def downgrade() -> None:
    op.drop_table("phrasal_verb")
