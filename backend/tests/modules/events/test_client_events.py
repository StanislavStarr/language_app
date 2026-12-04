from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.events.events_api import EVENTS_URL, recorded, send
from tests.modules.study.study_setup import signed_in_user

BOOK_ID = "11111111-1111-4111-8111-111111111111"


async def test_a_batch_of_client_events_is_stored_for_the_user(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)

    status = await send(
        client,
        headers,
        {"name": "book_opened", "payload": {"book_id": BOOK_ID}},
        {"name": "meaning_chosen", "payload": {"accepted_recommendation": True}},
        {"name": "word_tapped"},
    )

    assert status == 204
    assert await recorded(db_session, user_id) == [
        ("book_opened", {"book_id": BOOK_ID}),
        ("meaning_chosen", {"accepted_recommendation": True}),
        ("word_tapped", {}),
    ]


async def test_server_only_and_unknown_events_are_rejected(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)

    server_only = await send(client, headers, {"name": "word_added", "payload": {}})
    unknown = await send(client, headers, {"name": "made_up"})

    assert (server_only, unknown) == (422, 422)
    assert await recorded(db_session, user_id) == []


async def test_payload_keys_and_values_are_validated(client: AsyncClient) -> None:
    headers, _ = await signed_in_user(client)

    extra_key = await send(client, headers, {"name": "word_tapped", "payload": {"word": "bank"}})
    long_value = await send(
        client, headers, {"name": "book_opened", "payload": {"book_id": "x" * 65}}
    )
    nested = await send(client, headers, {"name": "book_opened", "payload": {"book_id": {"a": 1}}})

    assert (extra_key, long_value, nested) == (422, 422, 422)


async def test_a_batch_has_between_one_and_twenty_events(client: AsyncClient) -> None:
    headers, _ = await signed_in_user(client)
    event: dict[str, object] = {"name": "word_tapped"}

    empty = await send(client, headers)
    twenty = await send(client, headers, *[event] * 20)
    too_many = await send(client, headers, *[event] * 21)

    assert (empty, twenty, too_many) == (422, 204, 422)


async def test_events_require_authentication(client: AsyncClient) -> None:
    response = await client.post(EVENTS_URL, json={"events": [{"name": "word_tapped"}]})

    assert response.status_code == 401


async def test_payload_values_must_have_the_expected_shape(client: AsyncClient) -> None:
    headers, _ = await signed_in_user(client)

    not_a_uuid = await send(client, headers, {"name": "book_opened", "payload": {"book_id": "b1"}})
    free_text = await send(
        client, headers, {"name": "study_stage_completed", "payload": {"stage": "Free text!"}}
    )
    not_a_flag = await send(
        client, headers, {"name": "meaning_chosen", "payload": {"accepted_recommendation": "yes"}}
    )

    assert (not_a_uuid, free_text, not_a_flag) == (422, 422, 422)
