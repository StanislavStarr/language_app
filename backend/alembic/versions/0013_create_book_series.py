from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0013"
down_revision: str | None = "0012"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "book_series",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("owner_user_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=100), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["owner_user_id"],
            ["user.id"],
            name=op.f("fk_book_series_owner_user_id_user"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_book_series")),
    )
    op.create_index(
        op.f("ix_book_series_owner_user_id"), "book_series", ["owner_user_id"], unique=False
    )
    op.create_table(
        "book_series_item",
        sa.Column("series_id", sa.Uuid(), nullable=False),
        sa.Column("book_id", sa.Uuid(), nullable=False),
        sa.Column("owner_user_id", sa.Uuid(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(
            ["book_id"],
            ["book.id"],
            name=op.f("fk_book_series_item_book_id_book"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["owner_user_id"],
            ["user.id"],
            name=op.f("fk_book_series_item_owner_user_id_user"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["series_id"],
            ["book_series.id"],
            name=op.f("fk_book_series_item_series_id_book_series"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("series_id", "book_id", name=op.f("pk_book_series_item")),
        sa.UniqueConstraint(
            "owner_user_id", "book_id", name=op.f("uq_book_series_item_owner_user_id")
        ),
        sa.UniqueConstraint("series_id", "position", name=op.f("uq_book_series_item_series_id")),
    )
    op.create_index(
        op.f("ix_book_series_item_book_id"), "book_series_item", ["book_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_book_series_item_book_id"), table_name="book_series_item")
    op.drop_table("book_series_item")
    op.drop_index(op.f("ix_book_series_owner_user_id"), table_name="book_series")
    op.drop_table("book_series")
