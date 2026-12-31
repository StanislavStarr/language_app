from uuid import UUID

from app.modules.study.models import StudySession
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.study.study_setup import STUDY_URL, ready_item, signed_in_user

DEFAULT_STAGES = ["introduction", "matching", "sentence", "definition"]


async def start(
    client: AsyncClient, session: AsyncSession, words: tuple[str, ...]
) -> tuple[dict[str, str], UUID]:
    headers, user_id = await signed_in_user(client)
    for word in words:
        await ready_item(session, user_id, word)
    response = await client.post(STUDY_URL, json={"size": 20}, headers=headers)
    return headers, UUID(response.json()["id"])


async def test_the_chosen_stages_are_returned_and_restored(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id = await start(client, db_session, ("a1", "a2", "a3"))

    restored = await client.get(f"{STUDY_URL}/{session_id}", headers=headers)
    active = await client.get(f"{STUDY_URL}/active", headers=headers)

    assert restored.json()["stages"] == DEFAULT_STAGES
    assert active.json()["stages"] == DEFAULT_STAGES


async def test_phrases_only_sessions_skip_the_sentence_mechanic(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id = await start(client, db_session, ("look up", "give in"))

    body = (await client.get(f"{STUDY_URL}/{session_id}", headers=headers)).json()

    assert body["stages"] == ["introduction", "matching", "definition", "assemble"]


async def test_a_session_without_stages_uses_the_old_order(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id = await start(client, db_session, ("a1", "a2"))
    study = await db_session.get(StudySession, session_id)
    assert study is not None
    study.stages = None
    await db_session.flush()

    body = (await client.get(f"{STUDY_URL}/{session_id}", headers=headers)).json()

    assert body["stages"] == DEFAULT_STAGES


async def test_progress_follows_the_order_of_the_session(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id = await start(client, db_session, ("a1", "a2"))
    study = await db_session.get(StudySession, session_id)
    assert study is not None
    study.stages = ["introduction", "definition", "matching", "sentence"]
    await db_session.flush()
    url = f"{STUDY_URL}/{session_id}/progress"

    forward = await client.patch(
        url, json={"current_stage": "matching", "stage_state": {}}, headers=headers
    )
    back = await client.patch(
        url, json={"current_stage": "definition", "stage_state": {}}, headers=headers
    )

    assert forward.status_code == 200
    assert back.status_code == 422
    assert back.json()["error"]["details"] == {"reason": "stage_moved_back"}


async def test_a_stage_outside_the_session_is_refused(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id = await start(client, db_session, ("look up", "give in"))

    response = await client.patch(
        f"{STUDY_URL}/{session_id}/progress",
        json={"current_stage": "sentence", "stage_state": {}},
        headers=headers,
    )

    assert response.status_code == 422
    assert response.json()["error"]["details"] == {"reason": "stage_not_in_session"}


async def test_the_vanish_stage_can_be_saved_when_the_session_has_it(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id = await start(client, db_session, ("a1", "a2", "a3", "a4"))
    study = await db_session.get(StudySession, session_id)
    assert study is not None
    study.stages = ["introduction", "matching", "vanish", "definition"]
    await db_session.flush()

    response = await client.patch(
        f"{STUDY_URL}/{session_id}/progress",
        json={"current_stage": "vanish", "stage_state": {}},
        headers=headers,
    )
    restored = await client.get(f"{STUDY_URL}/{session_id}", headers=headers)

    assert response.status_code == 200
    assert restored.json()["current_stage"] == "vanish"
    assert restored.json()["stages"] == ["introduction", "matching", "vanish", "definition"]


async def test_the_assemble_stage_can_be_saved_when_the_session_has_it(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, session_id = await start(client, db_session, ("look up", "give in"))
    study = await db_session.get(StudySession, session_id)
    assert study is not None
    study.stages = ["introduction", "assemble", "matching", "definition"]
    await db_session.flush()

    response = await client.patch(
        f"{STUDY_URL}/{session_id}/progress",
        json={"current_stage": "assemble", "stage_state": {"item_index": 1, "attempts": 2}},
        headers=headers,
    )

    assert response.status_code == 200


async def test_a_session_gets_exactly_the_mechanics_the_user_chose(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    for word in ("a1", "a2", "a3"):
        await ready_item(db_session, user_id, word)

    response = await client.post(
        STUDY_URL, json={"size": 20, "mechanics": ["assemble", "matching"]}, headers=headers
    )

    assert response.status_code == 201
    assert response.json()["stages"] == ["introduction", "assemble", "matching"]


async def test_a_session_may_keep_only_the_card(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    for word in ("a1", "a2"):
        await ready_item(db_session, user_id, word)

    response = await client.post(STUDY_URL, json={"size": 20, "mechanics": []}, headers=headers)

    assert response.json()["stages"] == ["introduction"]


async def test_unknown_or_repeated_mechanics_are_rejected(client: AsyncClient) -> None:
    headers, _ = await signed_in_user(client)

    for mechanics in (["introduction"], ["suitcase"], ["matching", "matching"]):
        response = await client.post(
            STUDY_URL, json={"size": 20, "mechanics": mechanics}, headers=headers
        )
        assert response.status_code == 422


async def test_irregular_verb_sessions_do_not_take_mechanics(client: AsyncClient) -> None:
    headers, _ = await signed_in_user(client)

    response = await client.post(
        STUDY_URL,
        json={"kind": "irregular_verbs", "size": 5, "mechanics": ["matching"]},
        headers=headers,
    )

    assert response.status_code == 422
