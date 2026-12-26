from uuid import UUID

from app.core.config import Settings
from app.modules.usage.dependencies import get_usage_service
from app.modules.usage.repository import DailyUsageRepository
from app.modules.usage.service import UsageService
from app.modules.vocabulary.models import UserVocabularyItem
from fastapi import FastAPI
from httpx import AsyncClient, Response
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession
from tests.fakes.scheduler import RecordingScheduler
from tests.modules.enrichment.enrichment_setup import (
    fake_ai,
    meaning_without_translation,
    saved_item,
)
from tests.modules.enrichment.test_enrichment_request import add_content, units_spent
from tests.modules.lexicon.conftest import InstallProviders
from tests.modules.vocabulary.vocabulary_api import (
    COLLECTIONS_URL,
    VOCABULARY_URL,
    new_meaning_id,
    save,
)

PREPARE_URL = f"{VOCABULARY_URL}/prepare-for-study"


async def prepare(client: AsyncClient, headers: dict[str, str], **body: object) -> Response:
    return await client.post(PREPARE_URL, json=body, headers=headers)


async def three_words(
    client: AsyncClient, session: AsyncSession
) -> tuple[dict[str, str], list[UUID]]:
    headers, first = await saved_item(client, await meaning_without_translation(session, "bank"))
    _, second = await saved_item(
        client, await meaning_without_translation(session, "rock"), headers
    )
    _, third = await saved_item(client, await meaning_without_translation(session, "lamp"), headers)
    return headers, [first, second, third]


async def set_study_counts(session: AsyncSession, counts: dict[UUID, int]) -> None:
    for item_id, count in counts.items():
        await session.execute(
            update(UserVocabularyItem)
            .where(UserVocabularyItem.id == item_id)
            .values(study_count=count)
        )


async def test_the_words_that_the_study_would_pick_first_are_prepared(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    headers, [first, second, third] = await three_words(client, db_session)
    await set_study_counts(db_session, {first: 5, second: 0, third: 1})

    response = await prepare(client, headers, count=2)

    assert response.status_code == 202
    assert response.json() == {
        "items": [
            {"id": str(second), "enrichment_status": "enriching"},
            {"id": str(third), "enrichment_status": "enriching"},
        ],
        "limit_reached": False,
    }
    assert scheduler.scheduled == [second, third]
    assert await units_spent(db_session) == 2


async def test_chosen_words_are_prepared_in_the_given_order(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    headers, [first, second, third] = await three_words(client, db_session)

    response = await prepare(client, headers, item_ids=[str(third), str(first)])

    assert [item["id"] for item in response.json()["items"]] == [str(third), str(first)]
    assert scheduler.scheduled == [third, first]
    assert second not in scheduler.scheduled


async def test_words_with_a_cached_result_are_ready_at_once_and_cost_nothing(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    meaning_id = await new_meaning_id(db_session, "bank")
    await add_content(db_session, meaning_id)
    headers, item_id = await saved_item(client, meaning_id)

    response = await prepare(client, headers, item_ids=[str(item_id)])

    assert response.json()["items"] == [{"id": str(item_id), "enrichment_status": "ready"}]
    assert scheduler.scheduled == []
    assert await units_spent(db_session) == 0


async def test_the_batch_stops_when_the_daily_limit_is_reached_and_keeps_what_was_started(
    client: AsyncClient,
    app: FastAPI,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    settings = Settings(daily_limit_enrichment_free=1)
    app.dependency_overrides[get_usage_service] = lambda: UsageService(
        db_session, DailyUsageRepository(db_session), settings
    )
    headers, [first, second, third] = await three_words(client, db_session)

    response = await prepare(client, headers, item_ids=[str(first), str(second), str(third)])

    assert response.status_code == 202
    assert response.json()["limit_reached"] is True
    assert [item["id"] for item in response.json()["items"]] == [str(first)]
    assert scheduler.scheduled == [first]


async def test_the_next_words_are_taken_from_the_chosen_collection_only(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    headers, [first, _, _] = await three_words(client, db_session)
    collection = (
        await client.post(COLLECTIONS_URL, json={"name": "Topic"}, headers=headers)
    ).json()
    other = await save(
        client,
        headers,
        await meaning_without_translation(db_session, "river"),
        [UUID(collection["id"])],
    )

    response = await prepare(client, headers, count=5, collection_id=collection["id"])

    assert [item["id"] for item in response.json()["items"]] == [other.json()["id"]]
    assert first not in scheduler.scheduled


async def test_someone_elses_word_cannot_be_prepared(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    install_providers(ai=fake_ai())
    await three_words(client, db_session)
    _, strangers_item = await saved_item(client, await meaning_without_translation(db_session, "x"))
    headers, _ = await saved_item(client, await meaning_without_translation(db_session, "y"))

    response = await prepare(client, headers, item_ids=[str(strangers_item)])

    assert response.status_code == 404


async def test_the_request_names_either_words_or_a_count(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, [first, _, _] = await three_words(client, db_session)

    both = await prepare(client, headers, item_ids=[str(first)], count=2)
    neither = await prepare(client, headers)
    collection_with_words = await prepare(
        client, headers, item_ids=[str(first)], collection_id=str(first)
    )
    too_many = await prepare(client, headers, count=51)

    assert [r.status_code for r in (both, neither, collection_with_words, too_many)] == [422] * 4


async def test_without_a_provider_nothing_is_prepared_and_nothing_is_spent(
    client: AsyncClient, db_session: AsyncSession, scheduler: RecordingScheduler
) -> None:
    headers, [first, _, _] = await three_words(client, db_session)

    response = await prepare(client, headers, item_ids=[str(first)])

    assert (response.status_code, response.json()["error"]["code"]) == (
        503,
        "ai_temporarily_unavailable",
    )
    assert scheduler.scheduled == []
    assert await units_spent(db_session) == 0


async def test_a_plan_without_enrichment_gets_the_subscription_error(
    client: AsyncClient,
    app: FastAPI,
    db_session: AsyncSession,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    app.dependency_overrides[get_usage_service] = lambda: UsageService(
        db_session,
        DailyUsageRepository(db_session),
        Settings(daily_limit_enrichment_free=0),
    )
    headers, [first, _, _] = await three_words(client, db_session)

    response = await prepare(client, headers, item_ids=[str(first)])

    assert (response.status_code, response.json()["error"]["code"]) == (403, "plan_required")


async def test_a_limit_that_is_already_reached_prepares_nothing_but_is_not_an_error(
    client: AsyncClient,
    app: FastAPI,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    app.dependency_overrides[get_usage_service] = lambda: UsageService(
        db_session,
        DailyUsageRepository(db_session),
        Settings(daily_limit_enrichment_free=1),
    )
    headers, [first, second, _] = await three_words(client, db_session)
    await prepare(client, headers, item_ids=[str(first)])
    scheduler.scheduled.clear()

    response = await prepare(client, headers, item_ids=[str(second)])

    assert response.status_code == 202
    assert response.json() == {"items": [], "limit_reached": True}
    assert scheduler.scheduled == []


async def test_the_statuses_are_read_without_starting_anything(
    client: AsyncClient,
    db_session: AsyncSession,
    scheduler: RecordingScheduler,
    install_providers: InstallProviders,
) -> None:
    install_providers(ai=fake_ai())
    headers, [first, second, _] = await three_words(client, db_session)
    await prepare(client, headers, item_ids=[str(first)])
    scheduler.scheduled.clear()

    response = await client.post(
        f"{VOCABULARY_URL}/enrichment-statuses",
        json={"item_ids": [str(first), str(second)]},
        headers=headers,
    )

    assert response.status_code == 200
    assert {item["id"]: item["enrichment_status"] for item in response.json()["items"]} == {
        str(first): "enriching",
        str(second): "pending",
    }
    assert scheduler.scheduled == []
    assert await units_spent(db_session) == 1


async def test_the_statuses_of_someone_elses_words_are_not_shown(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    _, [first, _, _] = await three_words(client, db_session)
    headers, _ = await saved_item(client, await meaning_without_translation(db_session, "other"))

    response = await client.post(
        f"{VOCABULARY_URL}/enrichment-statuses", json={"item_ids": [str(first)]}, headers=headers
    )

    assert response.json() == {"items": []}
