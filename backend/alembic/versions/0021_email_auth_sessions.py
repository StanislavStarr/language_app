from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0021"
down_revision: str | None = "0020"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

PROVIDER_CONSTRAINT = "ck_auth_identity_auth_provider"


def upgrade() -> None:
    op.execute("DELETE FROM auth_identity WHERE provider = 'device'")
    op.drop_constraint(op.f(PROVIDER_CONSTRAINT), "auth_identity", type_="check")
    op.create_check_constraint(op.f(PROVIDER_CONSTRAINT), "auth_identity", "provider = 'email'")
    op.add_column(
        "auth_identity", sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.create_table(
        "auth_session",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("family_id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.String(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("rotated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["user.id"],
            name=op.f("fk_auth_session_user_id_user"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_auth_session")),
        sa.UniqueConstraint("token_hash", name=op.f("uq_auth_session_token_hash")),
    )
    op.create_index(op.f("ix_auth_session_user_id"), "auth_session", ["user_id"])
    op.create_index(op.f("ix_auth_session_family_id"), "auth_session", ["family_id"])
    op.create_table(
        "auth_attempt",
        sa.Column("id", sa.BigInteger(), nullable=False),
        sa.Column("key_hash", sa.String(), nullable=False),
        sa.Column("attempted_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_auth_attempt")),
    )
    op.create_index(op.f("ix_auth_attempt_key_hash"), "auth_attempt", ["key_hash"])
    op.create_index(op.f("ix_auth_attempt_attempted_at"), "auth_attempt", ["attempted_at"])


def downgrade() -> None:
    op.drop_index(op.f("ix_auth_attempt_attempted_at"), table_name="auth_attempt")
    op.drop_index(op.f("ix_auth_attempt_key_hash"), table_name="auth_attempt")
    op.drop_table("auth_attempt")
    op.drop_index(op.f("ix_auth_session_family_id"), table_name="auth_session")
    op.drop_index(op.f("ix_auth_session_user_id"), table_name="auth_session")
    op.drop_table("auth_session")
    op.drop_column("auth_identity", "verified_at")
    op.execute("DELETE FROM auth_identity WHERE provider = 'email'")
    op.drop_constraint(op.f(PROVIDER_CONSTRAINT), "auth_identity", type_="check")
    op.create_check_constraint(op.f(PROVIDER_CONSTRAINT), "auth_identity", "provider = 'device'")
