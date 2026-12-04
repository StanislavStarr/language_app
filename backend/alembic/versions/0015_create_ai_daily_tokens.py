from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0015"
down_revision: str | None = "0014"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "ai_daily_tokens",
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("tokens", sa.BigInteger(), nullable=False),
        sa.CheckConstraint("tokens >= 0", name=op.f("ck_ai_daily_tokens_tokens_non_negative")),
        sa.PrimaryKeyConstraint("day", name=op.f("pk_ai_daily_tokens")),
    )


def downgrade() -> None:
    op.drop_table("ai_daily_tokens")
