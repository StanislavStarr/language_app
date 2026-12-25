from datetime import UTC, datetime, timedelta
from uuid import UUID

import pytest
from app.core.config import Settings
from app.integrations.ai.prompts.meaning_content import PROMPT_VERSION
from app.integrations.ai.tiers import AIProviders
from app.modules.enrichment.dependencies import get_enrichment_scheduler
from app.modules.languages.enums import CefrLevel
from app.modules.lexicon.enums import MeaningContentStatus
from app.modules.lexicon.models import MeaningContent
from app.modules.usage.dependencies import get_usage_service
from app.modules.usage.enums import UsageKind
from app.modules.usage.models import DailyUsage
from app.modules.usage.repository import DailyUsageRepository
from app.modules.usage.service import UsageService
from app.modules.vocabulary.enums import EnrichmentStatus
from app.modules.vocabulary.models import UserVocabularyItem
from fastapi import FastAPI
from httpx import AsyncClient, Response
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, sign_in_new_user
from tests.fakes.scheduler import FailingScheduler, RecordingScheduler
from tests.modules.enrichment.enrichment_setup import (
    card,
    fake_ai,
    meaning_without_translation,
    saved_item,
)
from tests.modules.lexicon.conftest import InstallProviders
from tests.modules.vocabulary.vocabulary_api import VOCABULARY_URL, new_meaning_id


def enrichment_url(item_id: UUID) -> str:
    return f"{VOCABULARY_URL}/{item_id}/enrichment"


async def request(client: AsyncClient, headers: dict[str, str], item_id: UUID) -> Response:
    return await client.post(enrichment_url(item_id), headers=headers)


async def add_content(
    session: AsyncSession, meaning_id: int, level: CefrLevel = CefrLevel.A1
) -> MeaningContent:
    content = MeaningContent(
        meaning_id=meaning_id,
        cefr_level=level,
        definition="A place for money.",
        example="She went to the bank.",
        status=MeaningContentStatus.READY,
        provider="test",
        model="test",
        prompt_version=PROMPT_VERSION,
        generated_at=datetime.now(UTC),
    )
    session.add(content)
    await session.flush()
    return content


async def units_spent(session: AsyncSession, kind: UsageKind = UsageKind.ENRICHMENT) -> int:
    rows = await session.scalars(select(DailyUsage.count).where(DailyUsage.kind == kind))
    return sum(rows)


def limit_enrichment_to(app: FastAPI, session: AsyncSession, free: int) -> None:
    settings = Settings(daily_limit_enrichment_free=free)
    app.dependency_overrides[get_usage_service] = lambda: UsageService(
        session, DailyUsageRepository(session), settings
    )


async def test_opening_a_card_without_a_cached_result_starts_the_job_and_spends_one_unit(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    headers, item_id = await saved_item(client, await meaning_without_translation(db_session))

    response = await request(client, headers, item_id)

    assert response.status_code == 202
    assert response.json() == {"enrichment_status": "enriching"}
    assert scheduler.scheduled == [item_id]
    assert await units_spent(db_session) == 1
    assert (await card(client, headers, item_id))["enrichment_status"] == "enriching"


async def test_asking_again_while_the_card_is_being_prepared_costs_nothing(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    headers, item_id = await saved_item(client, await meaning_without_translation(db_session))

    await request(client, headers, item_id)
    second = await request(client, headers, item_id)

    assert second.json() == {"enrichment_status": "enriching"}
    assert scheduler.scheduled == [item_id]
    assert await units_spent(db_session) == 1


async def test_a_result_that_is_already_cached_is_attached_for_free(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    meaning_id = await new_meaning_id(db_session, "bank")
    await add_content(db_session, meaning_id)
    headers, item_id = await saved_item(client, meaning_id)

    response = await request(client, headers, item_id)

    assert response.json() == {"enrichment_status": "ready"}
    assert scheduler.scheduled == []
    assert await units_spent(db_session) == 0
    body = await card(client, headers, item_id)
    assert body["content"] == {
        "definition": "A place for money.",
        "example": "She went to the bank.",
    }


async def test_a_level_change_starts_nothing_until_the_word_is_opened_again(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    meaning_id = await new_meaning_id(db_session, "bank")
    await add_content(db_session, meaning_id)
    headers, item_id = await saved_item(client, meaning_id)
    await request(client, headers, item_id)

    await client.patch("/api/v1/users/me", json={"cefr_level": "B2"}, headers=headers)

    assert scheduler.scheduled == []
    assert await units_spent(db_session) == 0
    assert (await card(client, headers, item_id))["enrichment_status"] == "ready"

    second = await request(client, headers, item_id)

    assert second.json() == {"enrichment_status": "enriching"}
    assert scheduler.scheduled == [item_id]
    assert await units_spent(db_session) == 1


async def test_the_cached_result_for_the_new_level_replaces_the_old_one(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    install_providers(ai=fake_ai())
    meaning_id = await new_meaning_id(db_session, "bank")
    await add_content(db_session, meaning_id)
    b2 = await add_content(db_session, meaning_id, CefrLevel.B2)
    headers, item_id = await saved_item(client, meaning_id)
    await request(client, headers, item_id)
    await client.patch("/api/v1/users/me", json={"cefr_level": "B2"}, headers=headers)

    response = await request(client, headers, item_id)

    assert response.json() == {"enrichment_status": "ready"}
    item = await db_session.get_one(UserVocabularyItem, item_id)
    await db_session.refresh(item)
    assert item.meaning_content_id == b2.id
    assert await units_spent(db_session) == 0


async def test_after_the_daily_limit_the_card_stays_as_it_was(
    client: AsyncClient,
    app: FastAPI,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    limit_enrichment_to(app, db_session, free=1)
    headers, first = await saved_item(client, await meaning_without_translation(db_session, "bank"))
    _, second = await saved_item(
        client, await meaning_without_translation(db_session, "rock"), headers
    )

    accepted = await request(client, headers, first)
    refused = await request(client, headers, second)

    assert accepted.status_code == 202
    assert refused.status_code == 429
    assert refused.json()["error"]["code"] == "usage_limit_exceeded"
    assert refused.json()["error"]["details"]["kind"] == "enrichment"
    assert scheduler.scheduled == [first]
    assert (await card(client, headers, second))["enrichment_status"] == "pending"


async def test_a_plan_without_enrichment_is_asked_for_a_subscription(
    client: AsyncClient,
    app: FastAPI,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    limit_enrichment_to(app, db_session, free=0)
    headers, item_id = await saved_item(client, await meaning_without_translation(db_session))

    response = await request(client, headers, item_id)

    assert (response.status_code, response.json()["error"]["code"]) == (403, "plan_required")
    assert scheduler.scheduled == []
    assert (await card(client, headers, item_id))["enrichment_status"] == "pending"


async def test_without_ai_nothing_is_spent_and_the_card_stays_pending(
    client: AsyncClient, db_session: AsyncSession, scheduler: RecordingScheduler
) -> None:
    headers, item_id = await saved_item(client, await meaning_without_translation(db_session))

    response = await request(client, headers, item_id)

    assert (response.status_code, response.json()["error"]["code"]) == (
        503,
        "ai_temporarily_unavailable",
    )
    assert scheduler.scheduled == []
    assert await units_spent(db_session) == 0
    assert (await card(client, headers, item_id))["enrichment_status"] == "pending"


async def test_someone_elses_card_does_not_exist_for_the_caller(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    install_providers(ai=fake_ai())
    _, item_id = await saved_item(client, await meaning_without_translation(db_session))
    stranger = bearer(await sign_in_new_user(client))

    response = await request(client, stranger, item_id)

    assert (response.status_code, response.json()["error"]["code"]) == (
        404,
        "vocabulary_item_not_found",
    )


async def stick_for_an_hour(session: AsyncSession, item_id: UUID) -> None:
    await session.execute(
        update(UserVocabularyItem)
        .where(UserVocabularyItem.id == item_id)
        .values(updated_at=datetime.now(UTC) - timedelta(hours=1))
    )


async def test_a_card_that_has_been_stuck_for_long_is_started_again_only_once(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    headers, item_id = await saved_item(client, await meaning_without_translation(db_session))
    await request(client, headers, item_id)
    await stick_for_an_hour(db_session, item_id)

    restarted = await request(client, headers, item_id)
    right_after = await request(client, headers, item_id)

    assert restarted.json() == right_after.json() == {"enrichment_status": "enriching"}
    assert scheduler.scheduled == [item_id, item_id]
    assert await units_spent(db_session) == 2


@pytest.mark.parametrize("status", [EnrichmentStatus.PARTIAL, EnrichmentStatus.FAILED])
async def test_a_card_that_ended_partially_or_failed_is_prepared_again(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
    status: EnrichmentStatus,
) -> None:
    install_providers(ai=fake_ai())
    headers, item_id = await saved_item(client, await meaning_without_translation(db_session))
    await db_session.execute(
        update(UserVocabularyItem)
        .where(UserVocabularyItem.id == item_id)
        .values(enrichment_status=status)
    )

    response = await request(client, headers, item_id)

    assert response.json() == {"enrichment_status": "enriching"}
    assert scheduler.scheduled == [item_id]
    assert await units_spent(db_session) == 1


async def test_content_without_a_translation_still_needs_the_model(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    meaning_id = await meaning_without_translation(db_session)
    await add_content(db_session, meaning_id)
    headers, item_id = await saved_item(client, meaning_id)

    response = await request(client, headers, item_id)

    assert response.json() == {"enrichment_status": "enriching"}
    assert scheduler.scheduled == [item_id]


async def test_a_translation_without_content_still_needs_the_model(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    headers, item_id = await saved_item(client, await new_meaning_id(db_session, "bank"))

    response = await request(client, headers, item_id)

    assert response.json() == {"enrichment_status": "enriching"}
    assert scheduler.scheduled == [item_id]


async def test_when_the_job_cannot_be_queued_the_card_goes_back_to_where_it_was(
    client: AsyncClient,
    app: FastAPI,
    db_session: AsyncSession,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    app.dependency_overrides[get_enrichment_scheduler] = FailingScheduler
    headers, item_id = await saved_item(client, await meaning_without_translation(db_session))

    response = await request(client, headers, item_id)

    assert (response.status_code, response.json()["error"]["code"]) == (
        503,
        "ai_temporarily_unavailable",
    )
    assert (await card(client, headers, item_id))["enrichment_status"] == "pending"


async def test_a_free_card_needs_only_the_advanced_model_to_be_started(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=AIProviders(basic=None, advanced=fake_ai()))
    headers, item_id = await saved_item(client, await meaning_without_translation(db_session))

    response = await request(client, headers, item_id)

    assert response.status_code == 202
    assert scheduler.scheduled == [item_id]


async def test_the_basic_model_alone_cannot_prepare_a_card(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=AIProviders(basic=fake_ai(), advanced=None))
    headers, item_id = await saved_item(client, await meaning_without_translation(db_session))

    response = await request(client, headers, item_id)

    assert response.status_code == 503
    assert scheduler.scheduled == []
    assert await units_spent(db_session) == 0
