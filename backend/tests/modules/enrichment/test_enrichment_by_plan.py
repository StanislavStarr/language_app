from app.integrations.ai.tiers import AIProviders
from app.modules.enrichment.service import build_enrichment_service
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, make_premium, sign_in_new_user, user_id_of
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.modules.enrichment.enrichment_setup import (
    card,
    fake_ai,
    meaning_without_translation,
    saved_item,
)


def names(ai: FakeAIProvider) -> list[str]:
    return [name for name, _ in ai.calls]


async def test_a_free_card_is_prepared_by_the_basic_model_only(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, item_id = await saved_item(client, await meaning_without_translation(db_session))
    basic, advanced = fake_ai(), fake_ai()

    await build_enrichment_service(db_session, AIProviders(basic, advanced)).enrich_item(
        item_id, final_attempt=False
    )

    assert names(basic) == ["translate_meanings", "generate_meaning_content"]
    assert advanced.calls == []
    assert (await card(client, headers, item_id))["enrichment_status"] == "ready"


async def test_a_premium_card_is_prepared_by_the_advanced_model_only(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = bearer(await sign_in_new_user(client))
    await make_premium(db_session, await user_id_of(client, headers))
    _, item_id = await saved_item(client, await meaning_without_translation(db_session), headers)
    basic, advanced = fake_ai(), fake_ai()

    await build_enrichment_service(db_session, AIProviders(basic, advanced)).enrich_item(
        item_id, final_attempt=False
    )

    assert names(advanced) == ["translate_meanings", "generate_meaning_content"]
    assert basic.calls == []
