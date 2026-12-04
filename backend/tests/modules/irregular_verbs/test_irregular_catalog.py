from app.modules.lexicon.irregular_verbs import build_irregular_verb_catalog
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.irregular_verbs.verbs_setup import add_verb


async def test_verbs_by_ids_keep_the_requested_order_and_skip_unknown_ids(
    db_session: AsyncSession,
) -> None:
    go = await add_verb(db_session, "go", "went", "gone")
    take = await add_verb(db_session, "take", "took", "taken")
    catalog = build_irregular_verb_catalog(db_session)

    verbs = await catalog.verbs_by_ids([take.id, 999_999_999, go.id])

    assert [verb.base for verb in verbs] == ["take", "go"]


async def test_verbs_by_ids_for_no_ids_is_empty(db_session: AsyncSession) -> None:
    await add_verb(db_session, "go", "went", "gone")

    assert await build_irregular_verb_catalog(db_session).verbs_by_ids([]) == []
