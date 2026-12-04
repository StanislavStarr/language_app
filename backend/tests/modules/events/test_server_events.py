from uuid import UUID

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, sign_in_new_device
from tests.modules.books.book_samples import upload
from tests.modules.books.parsers.book_builders import build_fb2, english_paragraphs
from tests.modules.books.processing_setup import processing_for
from tests.modules.events.events_api import recorded
from tests.modules.study.study_setup import STUDY_URL, ready_item, signed_in_user
from tests.modules.vocabulary.vocabulary_api import create_collection, new_meaning_id, save


async def test_onboarding_is_recorded_once(client: AsyncClient, db_session: AsyncSession) -> None:
    token = await sign_in_new_device(client)
    patch = {"complete_onboarding": True}
    await client.patch("/api/v1/users/me", json=patch, headers=bearer(token))
    await client.patch("/api/v1/users/me", json=patch, headers=bearer(token))
    me = (await client.get("/api/v1/users/me", headers=bearer(token))).json()

    assert await recorded(db_session, UUID(me["id"])) == [("onboarding_completed", {})]


async def test_collections_and_words_are_recorded(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    await create_collection(client, headers)
    await save(client, headers, await new_meaning_id(db_session, "bank"))
    await save(client, headers, await new_meaning_id(db_session, "river"))

    assert await recorded(db_session, user_id) == [
        ("collection_created", {}),
        ("word_added", {"source": "manual"}),
        ("word_added", {"source": "manual"}),
    ]


async def test_a_failed_save_records_nothing(client: AsyncClient, db_session: AsyncSession) -> None:
    headers, user_id = await signed_in_user(client)
    meaning_id = await new_meaning_id(db_session, "bank")
    await save(client, headers, meaning_id)
    duplicate = await save(client, headers, meaning_id)

    assert duplicate.status_code == 409
    assert await recorded(db_session, user_id) == [("word_added", {"source": "manual"})]


async def test_study_start_and_completion_are_recorded_once(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    for word in ("apple", "pear"):
        await ready_item(db_session, user_id, word)
    started = await client.post(STUDY_URL, json={"size": 2}, headers=headers)
    url = f"{STUDY_URL}/{started.json()['id']}/complete"
    await client.post(url, headers=headers)
    await client.post(url, headers=headers)

    assert await recorded(db_session, user_id) == [
        ("study_started", {"kind": "vocabulary"}),
        ("study_completed", {"kind": "vocabulary"}),
    ]


CHAPTERS = [("The Arrival", english_paragraphs(3))]


async def test_an_upload_and_the_book_becoming_ready_are_recorded_once(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    uploaded = await upload(client, headers, "story.fb2", build_fb2(CHAPTERS))
    book_id = UUID(uploaded.json()["id"])
    service, _ = processing_for(db_session)
    await service.parse(book_id)
    await service.index(book_id)
    await service.index(book_id)

    assert await recorded(db_session, user_id) == [
        ("book_uploaded", {"book_id": str(book_id)}),
        ("book_ready", {"book_id": str(book_id)}),
    ]
