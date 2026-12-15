from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0019"
down_revision: str | None = "0018"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

BACKFILL = """
UPDATE irregular_verb AS verb
SET form_pattern = CASE
    WHEN lower(btrim(lexeme.text)) = lower(btrim(verb.past_simple))
        AND lower(btrim(verb.past_simple)) = lower(btrim(verb.past_participle)) THEN 'AAA'
    WHEN lower(btrim(verb.past_simple)) = lower(btrim(verb.past_participle)) THEN 'ABB'
    WHEN lower(btrim(lexeme.text)) = lower(btrim(verb.past_participle)) THEN 'ABA'
    ELSE 'ABC'
END
FROM lexeme
WHERE lexeme.id = verb.base_lexeme_id
"""


def upgrade() -> None:
    op.add_column("irregular_verb", sa.Column("form_pattern", sa.String(length=3), nullable=True))
    op.execute(BACKFILL)
    op.alter_column("irregular_verb", "form_pattern", nullable=False)
    op.create_check_constraint(
        op.f("ck_irregular_verb_form_pattern"),
        "irregular_verb",
        "form_pattern IN ('AAA', 'ABB', 'ABA', 'ABC')",
    )


def downgrade() -> None:
    op.drop_constraint(op.f("ck_irregular_verb_form_pattern"), "irregular_verb", type_="check")
    op.drop_column("irregular_verb", "form_pattern")
