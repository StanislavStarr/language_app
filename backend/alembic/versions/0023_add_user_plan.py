from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0023"
down_revision: str | None = "0022"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

USAGE_KIND_CONSTRAINT = "ck_daily_usage_usage_kind"
OLD_KINDS = ("ai_lookup", "book_question", "book_upload")
NEW_KINDS = (*OLD_KINDS, "enrichment", "text_translation")


def kind_condition(kinds: Sequence[str]) -> str:
    return "kind IN (" + ", ".join(f"'{kind}'" for kind in kinds) + ")"


def upgrade() -> None:
    op.add_column(
        "user",
        sa.Column(
            "plan",
            sa.Enum(
                "free",
                "premium",
                name="user_plan",
                native_enum=False,
                length=16,
                create_constraint=True,
            ),
            server_default="free",
            nullable=False,
        ),
    )
    op.drop_constraint(op.f(USAGE_KIND_CONSTRAINT), "daily_usage", type_="check")
    op.create_check_constraint(
        op.f(USAGE_KIND_CONSTRAINT), "daily_usage", kind_condition(NEW_KINDS)
    )


def downgrade() -> None:
    op.execute("DELETE FROM daily_usage WHERE kind IN ('enrichment', 'text_translation')")
    op.drop_constraint(op.f(USAGE_KIND_CONSTRAINT), "daily_usage", type_="check")
    op.create_check_constraint(
        op.f(USAGE_KIND_CONSTRAINT), "daily_usage", kind_condition(OLD_KINDS)
    )
    op.drop_column("user", "plan")
