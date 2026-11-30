from app.modules.vocabulary.enums import EnrichmentStatus
from httpx import AsyncClient, Response
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.study.study_setup import STUDY_URL, ItemSpec, ready_item, signed_in_user
from tests.modules.vocabulary.vocabulary_api import create_collection


async def start(client: AsyncClient, headers: dict[str, str], **body: object) -> Response:
    return await client.post(STUDY_URL, json=body, headers=headers)


async def test_new_words_are_chosen_before_the_ones_already_studied(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    fresh = [await ready_item(db_session, user_id, word) for word in ("apple", "pear")]
    for word in ("plum", "fig"):
        await ready_item(db_session, user_id, word, ItemSpec(study_count=2))

    response = await start(client, headers, size=2)

    assert response.status_code == 201
    assert {item["id"] for item in response.json()["items"]} == {str(item.id) for item in fresh}


async def test_only_ready_cards_with_a_definition_and_a_translation_are_offered(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    good = [await ready_item(db_session, user_id, word) for word in ("apple", "pear")]
    partly = await ready_item(
        db_session, user_id, "partly", ItemSpec(status=EnrichmentStatus.PARTIAL)
    )
    await ready_item(db_session, user_id, "waiting", ItemSpec(status=EnrichmentStatus.PENDING))
    await ready_item(db_session, user_id, "broken", ItemSpec(status=EnrichmentStatus.FAILED))
    await ready_item(db_session, user_id, "undefined", ItemSpec(definition=None))
    await ready_item(db_session, user_id, "silent", ItemSpec(translations=()))

    response = await start(client, headers, size=20)

    ids = {item["id"] for item in response.json()["items"]}
    assert ids == {str(item.id) for item in [*good, partly]}


async def test_fewer_than_two_ready_words_are_not_enough(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    await ready_item(db_session, user_id, "apple")
    await ready_item(db_session, user_id, "waiting", ItemSpec(status=EnrichmentStatus.PENDING))

    response = await start(client, headers, size=5)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "not_enough_words"
    assert response.json()["error"]["details"] == {"available": 1, "required": 2}


async def test_the_size_limits_the_number_of_words(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    for word in ("a1", "a2", "a3", "a4"):
        await ready_item(db_session, user_id, word)

    response = await start(client, headers, size=3)

    assert len(response.json()["items"]) == 3


async def test_a_session_can_be_limited_to_one_collection(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    inside = [await ready_item(db_session, user_id, word) for word in ("apple", "pear")]
    await ready_item(db_session, user_id, "outside")
    collection_id = await create_collection(client, headers)
    for item in inside:
        await client.post(
            f"/api/v1/collections/{collection_id}/items",
            json={"vocabulary_item_id": str(item.id)},
            headers=headers,
        )

    response = await start(client, headers, size=10, collection_id=str(collection_id))

    assert {item["id"] for item in response.json()["items"]} == {str(item.id) for item in inside}
    assert response.json()["collection_id"] == str(collection_id)


async def test_someone_elses_collection_is_not_found(client: AsyncClient) -> None:
    mine, _ = await signed_in_user(client)
    theirs, _ = await signed_in_user(client)
    collection_id = await create_collection(client, theirs)

    response = await start(client, mine, size=5, collection_id=str(collection_id))

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "collection_not_found"


async def test_other_users_words_are_never_offered(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    mine, my_id = await signed_in_user(client)
    _, their_id = await signed_in_user(client)
    await ready_item(db_session, my_id, "apple")
    await ready_item(db_session, their_id, "secret")
    await ready_item(db_session, their_id, "hidden")

    response = await start(client, mine, size=5)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "not_enough_words"


async def test_the_manual_mode_uses_exactly_the_chosen_words_in_the_given_order(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    items = [await ready_item(db_session, user_id, word) for word in ("a1", "a2", "a3")]
    chosen = [items[2], items[0]]

    response = await start(
        client, headers, mode="manual", item_ids=[str(item.id) for item in chosen]
    )

    assert [item["id"] for item in response.json()["items"]] == [str(item.id) for item in chosen]
    assert [item["position"] for item in response.json()["items"]] == [0, 1]


async def test_the_manual_mode_refuses_words_that_are_not_ready(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    ready = await ready_item(db_session, user_id, "apple")
    other = await ready_item(db_session, user_id, "pear")
    waiting = await ready_item(
        db_session, user_id, "waiting", ItemSpec(status=EnrichmentStatus.PENDING)
    )

    response = await start(
        client, headers, mode="manual", item_ids=[str(ready.id), str(other.id), str(waiting.id)]
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_study_items"
    assert response.json()["error"]["details"] == {"item_ids": [str(waiting.id)]}


async def test_the_request_must_match_its_mode(client: AsyncClient) -> None:
    headers, _ = await signed_in_user(client)
    some_id = "00000000-0000-0000-0000-000000000001"

    manual_without_ids = await start(client, headers, mode="manual")
    random_with_ids = await start(client, headers, mode="random", item_ids=[some_id])
    duplicated = await start(client, headers, mode="manual", item_ids=[some_id, some_id])
    too_small = await start(client, headers, size=1)
    too_big = await start(client, headers, size=51)

    statuses = [
        r.status_code for r in (manual_without_ids, random_with_ids, duplicated, too_small, too_big)
    ]
    assert statuses == [422, 422, 422, 422, 422]


async def test_starting_a_session_abandons_the_previous_active_one(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    for word in ("a1", "a2", "a3"):
        await ready_item(db_session, user_id, word)
    first = (await start(client, headers, size=2)).json()

    second = (await start(client, headers, size=3)).json()

    old = (await client.get(f"{STUDY_URL}/{first['id']}", headers=headers)).json()
    active = (await client.get(f"{STUDY_URL}/active", headers=headers)).json()
    assert old["status"] == "abandoned"
    assert active["id"] == second["id"]
    assert second["status"] == "active"


async def test_there_is_no_active_session_before_one_is_started(client: AsyncClient) -> None:
    headers, _ = await signed_in_user(client)

    response = await client.get(f"{STUDY_URL}/active", headers=headers)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "study_session_not_found"


async def test_someone_elses_session_is_not_found(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    mine, my_id = await signed_in_user(client)
    theirs, _ = await signed_in_user(client)
    for word in ("a1", "a2"):
        await ready_item(db_session, my_id, word)
    session_id = (await start(client, mine, size=2)).json()["id"]

    read = await client.get(f"{STUDY_URL}/{session_id}", headers=theirs)
    progress = await client.patch(
        f"{STUDY_URL}/{session_id}/progress",
        json={"current_stage": "matching", "stage_state": {}},
        headers=theirs,
    )
    complete = await client.post(f"{STUDY_URL}/{session_id}/complete", headers=theirs)

    assert [r.status_code for r in (read, progress, complete)] == [404, 404, 404]


async def test_every_study_endpoint_requires_authentication(client: AsyncClient) -> None:
    some = "00000000-0000-0000-0000-000000000001"

    responses = [
        await client.post(STUDY_URL, json={}),
        await client.get(f"{STUDY_URL}/active"),
        await client.get(f"{STUDY_URL}/{some}"),
        await client.patch(f"{STUDY_URL}/{some}/progress", json={}),
        await client.post(f"{STUDY_URL}/{some}/complete"),
    ]

    assert [r.status_code for r in responses] == [401] * 5
