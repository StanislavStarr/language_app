from uuid import UUID

from app.modules.lexicon.form_pattern import form_pattern
from app.modules.lexicon.models import IrregularVerb
from app.modules.study.models import StudySession
from httpx import AsyncClient, Response
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_lexeme
from tests.modules.study.study_setup import STUDY_URL, ready_item, signed_in_user

VERBS = (
    ("go", "went", "gone"),
    ("take", "took", "taken"),
    ("see", "saw", "seen"),
    ("do", "did", "done"),
)


async def seed_verbs(session: AsyncSession, count: int = 4) -> list[int]:
    ids: list[int] = []
    for base, past_simple, past_participle in VERBS[:count]:
        lexeme = await create_lexeme(session, base)
        verb = IrregularVerb(
            base_lexeme_id=lexeme.id,
            past_simple=past_simple,
            past_participle=past_participle,
            form_pattern=form_pattern(base, past_simple, past_participle),
            translation=f"перевод {base}",
        )
        session.add(verb)
        await session.flush()
        ids.append(verb.id)
    return ids


async def start_verbs(client: AsyncClient, headers: dict[str, str], **body: object) -> Response:
    return await client.post(STUDY_URL, json={"kind": "irregular_verbs", **body}, headers=headers)


async def test_a_verb_session_carries_the_verbs_and_no_vocabulary_items(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session)
    headers, _ = await signed_in_user(client)

    response = await start_verbs(client, headers, size=3)

    body = response.json()
    assert response.status_code == 201
    assert (body["kind"], body["current_stage"]) == ("irregular_verbs", "introduction")
    assert len(body["verbs"]) == 3
    assert body["items"] == []
    assert body["matching_order"] == []
    assert {verb["base"] for verb in body["verbs"]} <= {base for base, _, _ in VERBS}


async def test_the_session_has_at_most_as_many_verbs_as_exist(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session, 3)
    headers, _ = await signed_in_user(client)

    response = await start_verbs(client, headers, size=20)

    assert len(response.json()["verbs"]) == 3


async def test_the_session_can_be_read_again_with_its_verbs_in_the_same_order(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session)
    headers, _ = await signed_in_user(client)
    body = (await start_verbs(client, headers, size=4)).json()

    again = (await client.get(f"{STUDY_URL}/{body['id']}", headers=headers)).json()
    active = (await client.get(f"{STUDY_URL}/active", headers=headers)).json()

    assert again["verbs"] == body["verbs"] == active["verbs"]


async def test_without_enough_verbs_there_is_no_session(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session, 1)
    headers, _ = await signed_in_user(client)

    response = await start_verbs(client, headers, size=5)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "not_enough_words"


async def test_a_verb_session_takes_only_a_size(client: AsyncClient) -> None:
    headers, _ = await signed_in_user(client)
    some = "00000000-0000-0000-0000-000000000001"

    with_collection = await start_verbs(client, headers, collection_id=some)
    manual = await start_verbs(client, headers, mode="manual", item_ids=[some, some[:-1] + "2"])
    with_items = await start_verbs(client, headers, item_ids=[some])

    assert [r.status_code for r in (with_collection, manual, with_items)] == [422, 422, 422]


async def test_starting_a_verb_session_replaces_a_vocabulary_session_and_back(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session)
    headers, user_id = await signed_in_user(client)
    for word in ("a1", "a2"):
        await ready_item(db_session, user_id, word)
    vocabulary = (await client.post(STUDY_URL, json={"size": 2}, headers=headers)).json()

    verbs = (await start_verbs(client, headers, size=2)).json()
    back = (await client.post(STUDY_URL, json={"size": 2}, headers=headers)).json()

    assert (await client.get(f"{STUDY_URL}/{vocabulary['id']}", headers=headers)).json()[
        "status"
    ] == "abandoned"
    assert (await client.get(f"{STUDY_URL}/{verbs['id']}", headers=headers)).json()[
        "status"
    ] == "abandoned"
    assert back["status"] == "active"


async def test_verb_sessions_use_their_own_stages(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session)
    headers, _ = await signed_in_user(client)
    session_id = (await start_verbs(client, headers, size=3)).json()["id"]
    url = f"{STUDY_URL}/{session_id}/progress"

    wrong = await client.patch(
        url, json={"current_stage": "matching", "stage_state": {}}, headers=headers
    )
    forms = await client.patch(
        url, json={"current_stage": "forms", "stage_state": {"item_index": 2}}, headers=headers
    )
    past = await client.patch(
        url, json={"current_stage": "past_simple", "stage_state": {}}, headers=headers
    )

    assert wrong.json()["error"]["details"] == {"reason": "stage_not_in_session"}
    assert (forms.status_code, past.status_code) == (200, 200)


async def test_a_new_verb_session_has_the_suitcase_stage_and_accepts_it(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session)
    headers, _ = await signed_in_user(client)
    body = (await start_verbs(client, headers, size=3)).json()

    saved = await client.patch(
        f"{STUDY_URL}/{body['id']}/progress",
        json={"current_stage": "suitcase", "stage_state": {"item_index": 1, "attempts": 2}},
        headers=headers,
    )

    assert body["stages"] == ["introduction", "suitcase", "forms", "past_simple"]
    assert saved.status_code == 200


async def test_a_verb_session_without_stages_keeps_the_old_order_and_refuses_suitcase(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session)
    headers, _ = await signed_in_user(client)
    session_id = UUID((await start_verbs(client, headers, size=3)).json()["id"])
    study = await db_session.get(StudySession, session_id)
    assert study is not None
    study.stages = None
    await db_session.flush()

    restored = await client.get(f"{STUDY_URL}/{session_id}", headers=headers)
    refused = await client.patch(
        f"{STUDY_URL}/{session_id}/progress",
        json={"current_stage": "suitcase", "stage_state": {}},
        headers=headers,
    )

    assert restored.json()["stages"] == ["introduction", "forms", "past_simple"]
    assert refused.json()["error"]["details"] == {"reason": "stage_not_in_session"}


async def test_a_vocabulary_session_does_not_accept_verb_stages(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    for word in ("a1", "a2"):
        await ready_item(db_session, user_id, word)
    session_id = (await client.post(STUDY_URL, json={"size": 2}, headers=headers)).json()["id"]

    response = await client.patch(
        f"{STUDY_URL}/{session_id}/progress",
        json={"current_stage": "forms", "stage_state": {}},
        headers=headers,
    )

    assert response.status_code == 422
    assert response.json()["error"]["details"] == {"reason": "stage_not_in_session"}


async def test_the_verb_index_must_stay_inside_the_session(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session)
    headers, _ = await signed_in_user(client)
    session_id = (await start_verbs(client, headers, size=2)).json()["id"]

    response = await client.patch(
        f"{STUDY_URL}/{session_id}/progress",
        json={"current_stage": "forms", "stage_state": {"item_index": 2}},
        headers=headers,
    )

    assert response.json()["error"]["details"] == {"reason": "item_index_out_of_range"}


async def test_verbs_cannot_be_marked_as_matched_pairs(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session)
    headers, _ = await signed_in_user(client)
    session_id = (await start_verbs(client, headers, size=2)).json()["id"]

    response = await client.patch(
        f"{STUDY_URL}/{session_id}/progress",
        json={
            "current_stage": "forms",
            "stage_state": {"matched_item_ids": ["00000000-0000-0000-0000-000000000001"]},
        },
        headers=headers,
    )

    assert response.json()["error"]["details"] == {"reason": "unknown_matched_item"}


async def test_completing_a_verb_session_closes_it_without_touching_vocabulary(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    await seed_verbs(db_session)
    headers, user_id = await signed_in_user(client)
    word = await ready_item(db_session, user_id, "apple")
    session_id = (await start_verbs(client, headers, size=3)).json()["id"]

    first = await client.post(f"{STUDY_URL}/{session_id}/complete", headers=headers)
    second = await client.post(f"{STUDY_URL}/{session_id}/complete", headers=headers)

    assert (first.status_code, first.json()["status"], first.json()["studied_count"]) == (
        200,
        "completed",
        3,
    )
    assert second.json() == first.json()
    await db_session.refresh(word)
    assert word.study_count == 0
