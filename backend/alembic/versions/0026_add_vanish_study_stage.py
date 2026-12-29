from collections.abc import Sequence

from alembic import op

revision: str = "0026"
down_revision: str | None = "0025"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

CONSTRAINT = "ck_study_session_study_stage"
OLD_STAGES = ("introduction", "matching", "sentence", "definition", "forms", "past_simple")
NEW_STAGES = (*OLD_STAGES, "vanish")


def stage_condition(stages: Sequence[str]) -> str:
    return "current_stage IN (" + ", ".join(f"'{stage}'" for stage in stages) + ")"


def upgrade() -> None:
    op.drop_constraint(op.f(CONSTRAINT), "study_session", type_="check")
    op.create_check_constraint(op.f(CONSTRAINT), "study_session", stage_condition(NEW_STAGES))


def downgrade() -> None:
    op.execute(
        "DELETE FROM study_session WHERE current_stage = 'vanish' "
        "OR stages @> '[\"vanish\"]'::jsonb"
    )
    op.drop_constraint(op.f(CONSTRAINT), "study_session", type_="check")
    op.create_check_constraint(op.f(CONSTRAINT), "study_session", stage_condition(OLD_STAGES))
