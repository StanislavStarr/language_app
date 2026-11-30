from app.modules.users.models import User
from app.modules.vocabulary.repository import VocabularyRepository
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.study.study_setup import ItemSpec, ready_item, signed_in_user


async def test_a_small_limit_still_keeps_the_never_studied_words(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    _, user_id = await signed_in_user(client)
    user = await db_session.get_one(User, user_id)
    for word in ("a1", "a2", "a3"):
        await ready_item(db_session, user_id, word, ItemSpec(study_count=4))
    fresh = await ready_item(db_session, user_id, "fresh")

    chosen = await VocabularyRepository(db_session).study_candidates(
        user_id, user.native_language_id, None, None, 2
    )

    assert fresh.id in {candidate.id for candidate in chosen}
