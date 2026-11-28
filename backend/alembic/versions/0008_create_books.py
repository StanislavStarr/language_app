from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "book",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("owner_user_id", sa.Uuid(), nullable=True),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("author", sa.String(length=200), nullable=True),
        sa.Column(
            "format",
            sa.Enum(
                "epub",
                "fb2",
                "txt",
                name="book_format",
                native_enum=False,
                create_constraint=True,
                length=8,
            ),
            nullable=False,
        ),
        sa.Column(
            "status",
            sa.Enum(
                "uploaded",
                "parsing",
                "indexing",
                "ready",
                "failed",
                name="book_status",
                native_enum=False,
                create_constraint=True,
                length=16,
            ),
            nullable=False,
        ),
        sa.Column(
            "error_code",
            sa.Enum(
                "unsupported_format",
                "corrupted_file",
                "too_large",
                "not_english",
                "empty_book",
                "processing_failed",
                name="book_error_code",
                native_enum=False,
                create_constraint=True,
                length=32,
            ),
            nullable=True,
        ),
        sa.Column("file_sha256", sa.String(length=64), nullable=False),
        sa.Column("chapter_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("paragraph_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("word_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["owner_user_id"],
            ["user.id"],
            name=op.f("fk_book_owner_user_id_user"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_book")),
        sa.UniqueConstraint("owner_user_id", "file_sha256", name=op.f("uq_book_owner_user_id")),
    )
    op.create_index(op.f("ix_book_owner_user_id"), "book", ["owner_user_id"], unique=False)
    op.create_index(
        "uq_book_file_sha256_demo",
        "book",
        ["file_sha256"],
        unique=True,
        postgresql_where=sa.text("owner_user_id IS NULL"),
    )
    op.create_table(
        "book_chapter",
        sa.Column("id", sa.BigInteger(), nullable=False),
        sa.Column("book_id", sa.Uuid(), nullable=False),
        sa.Column("chapter_index", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.ForeignKeyConstraint(
            ["book_id"], ["book.id"], name=op.f("fk_book_chapter_book_id_book"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_book_chapter")),
        sa.UniqueConstraint("book_id", "chapter_index", name=op.f("uq_book_chapter_book_id")),
    )
    op.create_table(
        "book_upload",
        sa.Column("book_id", sa.Uuid(), nullable=False),
        sa.Column("content", sa.LargeBinary(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["book_id"], ["book.id"], name=op.f("fk_book_upload_book_id_book"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("book_id", name=op.f("pk_book_upload")),
    )
    op.create_table(
        "reading_progress",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("book_id", sa.Uuid(), nullable=False),
        sa.Column("paragraph_position", sa.Integer(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["book_id"],
            ["book.id"],
            name=op.f("fk_reading_progress_book_id_book"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["user.id"],
            name=op.f("fk_reading_progress_user_id_user"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "book_id", name=op.f("pk_reading_progress")),
    )
    op.create_index(
        op.f("ix_reading_progress_book_id"), "reading_progress", ["book_id"], unique=False
    )
    op.create_table(
        "book_paragraph",
        sa.Column("id", sa.BigInteger(), nullable=False),
        sa.Column("book_id", sa.Uuid(), nullable=False),
        sa.Column("chapter_id", sa.BigInteger(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("text", sa.String(), nullable=False),
        sa.Column("sentence_spans", sa.ARRAY(sa.Integer()), server_default="{}", nullable=False),
        sa.ForeignKeyConstraint(
            ["book_id"],
            ["book.id"],
            name=op.f("fk_book_paragraph_book_id_book"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["chapter_id"],
            ["book_chapter.id"],
            name=op.f("fk_book_paragraph_chapter_id_book_chapter"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_book_paragraph")),
        sa.UniqueConstraint("book_id", "position", name=op.f("uq_book_paragraph_book_id")),
    )
    op.create_index(
        op.f("ix_book_paragraph_chapter_id"), "book_paragraph", ["chapter_id"], unique=False
    )
    op.create_index(
        "ix_user_vocabulary_item_book_id",
        "user_vocabulary_item",
        ["book_id"],
        unique=False,
        postgresql_where=sa.text("book_id IS NOT NULL"),
    )
    op.create_index(
        "ix_user_vocabulary_item_paragraph_id",
        "user_vocabulary_item",
        ["paragraph_id"],
        unique=False,
        postgresql_where=sa.text("paragraph_id IS NOT NULL"),
    )
    op.create_foreign_key(
        op.f("fk_user_vocabulary_item_book_id_book"),
        "user_vocabulary_item",
        "book",
        ["book_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_foreign_key(
        op.f("fk_user_vocabulary_item_paragraph_id_book_paragraph"),
        "user_vocabulary_item",
        "book_paragraph",
        ["paragraph_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("fk_user_vocabulary_item_paragraph_id_book_paragraph"),
        "user_vocabulary_item",
        type_="foreignkey",
    )
    op.drop_constraint(
        op.f("fk_user_vocabulary_item_book_id_book"), "user_vocabulary_item", type_="foreignkey"
    )
    op.drop_index(
        "ix_user_vocabulary_item_paragraph_id",
        table_name="user_vocabulary_item",
        postgresql_where=sa.text("paragraph_id IS NOT NULL"),
    )
    op.drop_index(
        "ix_user_vocabulary_item_book_id",
        table_name="user_vocabulary_item",
        postgresql_where=sa.text("book_id IS NOT NULL"),
    )
    op.drop_index(op.f("ix_book_paragraph_chapter_id"), table_name="book_paragraph")
    op.drop_table("book_paragraph")
    op.drop_index(op.f("ix_reading_progress_book_id"), table_name="reading_progress")
    op.drop_table("reading_progress")
    op.drop_table("book_upload")
    op.drop_table("book_chapter")
    op.drop_index(
        "uq_book_file_sha256_demo",
        table_name="book",
        postgresql_where=sa.text("owner_user_id IS NULL"),
    )
    op.drop_index(op.f("ix_book_owner_user_id"), table_name="book")
    op.drop_table("book")
