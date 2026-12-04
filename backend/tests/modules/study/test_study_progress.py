from datetime import UTC, datetime
from uuid import UUID

from app.modules.study.models import StudySession
from app.modules.study.repository import StudyRepository
from app.modules.vocabulary.models import UserVocabularyItem
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.study.study_setup import STUDY_URL, ready_item, signed_in_user


async def started_session(
    client: AsyncClient, session: AsyncSession, words: tuple[str, ...] = ("a1", "a2", "a3")
) -> tuple[dict[str, str], UUID, list[UserVocabularyItem]]:
    headers, user_id = await signed_in_user(client)
    items = [await ready_item(session, user_id, word) for word in words]
    response = await client.post(STUDY_URL, json={"size": 20}, headers=headers)
    return headers, UUID(response.json()["id"]), items


def progress_url(session_id: UUID) -> str:
    return f"{STUDY_URL}/{session_id}/progress"


async def test_a_new_session_starts_at_the_introduction(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, _ = await started_session(client, db_session)

    body = (await client.get(f"{STUDY_URL}/{session_id}", headers=headers)).json()

    assert body["current_stage"] == "introduction"
    assert body["stage_state"] == {"item_index": 0, "attempts": 0, "matched_item_ids": []}


async def test_progress_is_saved_and_comes_back_with_the_session(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, items = await started_session(client, db_session)
    state = {"item_index": 2, "attempts": 1, "matched_item_ids": [str(items[0].id)]}

    saved = await client.patch(
        progress_url(session_id),
        json={"current_stage": "matching", "stage_state": state},
        headers=headers,
    )
    restored = (await client.get(f"{STUDY_URL}/active", headers=headers)).json()

    assert saved.status_code == 200
    assert saved.json() == {"current_stage": "matching", "stage_state": state}
    assert (restored["current_stage"], restored["stage_state"]) == ("matching", state)


async def test_the_stage_can_stay_the_same_but_not_go_back(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, _ = await started_session(client, db_session)
    for stage in ("sentence", "sentence"):
        ok = await client.patch(
            progress_url(session_id),
            json={"current_stage": stage, "stage_state": {}},
            headers=headers,
        )
        assert ok.status_code == 200

    back = await client.patch(
        progress_url(session_id),
        json={"current_stage": "matching", "stage_state": {}},
        headers=headers,
    )

    assert back.status_code == 422
    assert back.json()["error"]["code"] == "invalid_study_progress"
    assert back.json()["error"]["details"] == {"reason": "stage_moved_back"}


async def test_the_state_must_point_inside_the_session(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, _ = await started_session(client, db_session)
    stranger = "00000000-0000-0000-0000-000000000009"

    beyond = await client.patch(
        progress_url(session_id),
        json={"current_stage": "matching", "stage_state": {"item_index": 3}},
        headers=headers,
    )
    unknown = await client.patch(
        progress_url(session_id),
        json={"current_stage": "matching", "stage_state": {"matched_item_ids": [stranger]}},
        headers=headers,
    )

    assert beyond.json()["error"]["details"] == {"reason": "item_index_out_of_range"}
    assert unknown.json()["error"]["details"] == {"reason": "unknown_matched_item"}


async def test_malformed_progress_is_rejected(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, _ = await started_session(client, db_session)
    bodies = [
        {"current_stage": "bogus", "stage_state": {}},
        {"current_stage": "matching", "stage_state": {"attempts": 4}},
        {"current_stage": "matching", "stage_state": {"attempts": -1}},
        {"current_stage": "matching", "stage_state": {"extra": 1}},
        {"current_stage": "matching"},
    ]

    statuses = [
        (await client.patch(progress_url(session_id), json=body, headers=headers)).status_code
        for body in bodies
    ]

    assert statuses == [422] * 5


async def test_completing_counts_every_word_as_studied(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, items = await started_session(client, db_session)

    response = await client.post(f"{STUDY_URL}/{session_id}/complete", headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert (body["status"], body["studied_count"]) == ("completed", 3)
    datetime.fromisoformat(body["completed_at"])
    for item in items:
        await db_session.refresh(item)
        assert item.study_count == 1
        assert item.last_studied_at is not None


async def test_completing_twice_does_not_count_the_words_twice(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, items = await started_session(client, db_session)

    first = await client.post(f"{STUDY_URL}/{session_id}/complete", headers=headers)
    second = await client.post(f"{STUDY_URL}/{session_id}/complete", headers=headers)

    assert second.status_code == 200
    assert second.json() == first.json()
    await db_session.refresh(items[0])
    assert items[0].study_count == 1


async def test_a_completed_session_is_no_longer_active_and_takes_no_progress(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, _ = await started_session(client, db_session)
    await client.post(f"{STUDY_URL}/{session_id}/complete", headers=headers)

    active = await client.get(f"{STUDY_URL}/active", headers=headers)
    progress = await client.patch(
        progress_url(session_id),
        json={"current_stage": "definition", "stage_state": {}},
        headers=headers,
    )

    assert active.status_code == 404
    assert progress.status_code == 409
    assert progress.json()["error"]["code"] == "study_session_not_active"


async def test_an_abandoned_session_cannot_be_completed(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, items = await started_session(client, db_session)
    await client.post(STUDY_URL, json={"size": 2}, headers=headers)

    response = await client.post(f"{STUDY_URL}/{session_id}/complete", headers=headers)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "study_session_not_active"
    await db_session.refresh(items[0])
    assert items[0].study_count == 0


async def test_a_word_studied_before_is_counted_again(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, items = await started_session(client, db_session, ("a1", "a2"))
    await client.post(f"{STUDY_URL}/{session_id}/complete", headers=headers)
    again = (await client.post(STUDY_URL, json={"size": 2}, headers=headers)).json()["id"]

    await client.post(f"{STUDY_URL}/{again}/complete", headers=headers)

    await db_session.refresh(items[0])
    assert items[0].study_count == 2


async def test_the_same_pair_cannot_be_matched_twice(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, items = await started_session(client, db_session)
    twice = [str(items[0].id), str(items[0].id)]

    response = await client.patch(
        progress_url(session_id),
        json={"current_stage": "matching", "stage_state": {"matched_item_ids": twice}},
        headers=headers,
    )

    assert response.status_code == 422


async def test_words_of_another_users_session_cannot_be_matched(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, _ = await started_session(client, db_session)
    _, other_session, other_items = await started_session(client, db_session, ("b1", "b2"))

    response = await client.patch(
        progress_url(session_id),
        json={
            "current_stage": "matching",
            "stage_state": {"matched_item_ids": [str(other_items[0].id)]},
        },
        headers=headers,
    )

    assert response.json()["error"]["details"] == {"reason": "unknown_matched_item"}
    assert other_session != session_id


async def test_only_the_first_completion_claims_the_session(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    _, session_id, _ = await started_session(client, db_session)
    me = (await db_session.scalars(select(StudySession).where(StudySession.id == session_id))).one()
    repository = StudyRepository(db_session)
    now = datetime.now(UTC)

    first = await repository.claim_completion(me, now)
    second = await repository.claim_completion(me, now)

    assert (first, second) == (True, False)


async def test_stopping_a_session_makes_it_inactive_without_counting_words(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, items = await started_session(client, db_session)

    stopped = await client.post(f"{STUDY_URL}/{session_id}/abandon", headers=headers)
    again = await client.post(f"{STUDY_URL}/{session_id}/abandon", headers=headers)
    active = await client.get(f"{STUDY_URL}/active", headers=headers)
    complete = await client.post(f"{STUDY_URL}/{session_id}/complete", headers=headers)

    assert (stopped.status_code, again.status_code, active.status_code) == (204, 204, 404)
    assert complete.status_code == 409
    await db_session.refresh(items[0])
    assert items[0].study_count == 0


async def test_stopping_does_not_undo_a_completed_session(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id, _ = await started_session(client, db_session)
    await client.post(f"{STUDY_URL}/{session_id}/complete", headers=headers)

    stopped = await client.post(f"{STUDY_URL}/{session_id}/abandon", headers=headers)
    body = (await client.get(f"{STUDY_URL}/{session_id}", headers=headers)).json()

    assert stopped.status_code == 204
    assert body["status"] == "completed"


async def test_another_users_session_cannot_be_stopped(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    _, session_id, _ = await started_session(client, db_session)
    stranger, _ = await signed_in_user(client)

    response = await client.post(f"{STUDY_URL}/{session_id}/abandon", headers=stranger)

    assert response.status_code == 404
