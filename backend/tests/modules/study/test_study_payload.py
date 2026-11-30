from app.modules.vocabulary.enums import SourceType
from app.modules.vocabulary.models import UserVocabularyItem
from httpx import AsyncClient
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.study.study_setup import STUDY_URL, ItemSpec, ready_item, signed_in_user

BOOK_SENTENCE = "She went home yesterday."


async def started(client: AsyncClient, headers: dict[str, str]) -> dict[str, object]:
    response = await client.post(STUDY_URL, json={"size": 20}, headers=headers)
    assert response.status_code == 201
    body: dict[str, object] = response.json()
    return body


def by_text(session_body: dict[str, object]) -> dict[str, dict[str, object]]:
    items = session_body["items"]
    assert isinstance(items, list)
    return {item["text"]: item for item in items}


async def test_an_item_carries_everything_the_stages_need(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    spec = ItemSpec(
        definition="A round fruit.", example="I ate an apple.", translations=("яблоко", "плод")
    )
    await ready_item(db_session, user_id, "apple", spec)
    await ready_item(db_session, user_id, "pear")

    item = by_text(await started(client, headers))["apple"]

    assert item["translation"] == "яблоко"
    assert item["definition"] == "A round fruit."
    assert item["example"] == "I ate an apple."
    assert item["is_phrase"] is False
    assert set(item) == {
        "id", "position", "text", "is_phrase", "ipa", "audio_url",
        "translation", "definition", "example", "sentence",
    }  # fmt: skip


async def test_a_book_sentence_with_a_form_of_the_word_becomes_the_gap_sentence(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    spec = ItemSpec(
        forms=["went", "goes"],
        example="Every day I go to work.",
        source_type=SourceType.BOOK,
        source_context=BOOK_SENTENCE,
    )
    await ready_item(db_session, user_id, "go", spec)
    await ready_item(db_session, user_id, "pear")

    item = by_text(await started(client, headers))["go"]

    assert item["sentence"] == {"text": "She _____ home yesterday.", "answer": "went"}


async def test_a_book_sentence_that_is_too_long_gives_way_to_the_example(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    long_sentence = " ".join(["word"] * 25) + " went home."
    spec = ItemSpec(
        forms=["went"],
        example="Every day I go to work.",
        source_type=SourceType.BOOK,
        source_context=long_sentence,
    )
    await ready_item(db_session, user_id, "go", spec)
    await ready_item(db_session, user_id, "pear")

    item = by_text(await started(client, headers))["go"]

    assert item["sentence"] == {"text": "Every day I _____ to work.", "answer": "go"}


async def test_a_manual_context_is_not_used_only_the_card_example(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    spec = ItemSpec(
        forms=["went"],
        example="Every day I go to work.",
        source_type=SourceType.MANUAL,
        source_context=BOOK_SENTENCE,
    )
    await ready_item(db_session, user_id, "go", spec)
    await ready_item(db_session, user_id, "pear")

    item = by_text(await started(client, headers))["go"]

    assert item["sentence"] == {"text": "Every day I _____ to work.", "answer": "go"}


async def test_a_word_without_a_usable_sentence_has_none(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    await ready_item(db_session, user_id, "apple", ItemSpec(example="Nothing relevant here."))
    await ready_item(db_session, user_id, "pear", ItemSpec(example=None))

    items = by_text(await started(client, headers))

    assert items["apple"]["sentence"] is None
    assert items["pear"]["sentence"] is None


async def test_a_phrase_has_no_gap_sentence_even_with_an_example(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    await ready_item(
        db_session, user_id, "look forward to", ItemSpec(example="I look forward to it.")
    )
    await ready_item(db_session, user_id, "pear")

    phrase = by_text(await started(client, headers))["look forward to"]

    assert phrase["is_phrase"] is True
    assert phrase["sentence"] is None


async def test_the_matching_order_is_stable_and_covers_every_item(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    for word in ("a1", "a2", "a3", "a4", "a5"):
        await ready_item(db_session, user_id, word)
    body = await started(client, headers)

    again = (await client.get(f"{STUDY_URL}/{body['id']}", headers=headers)).json()
    active = (await client.get(f"{STUDY_URL}/active", headers=headers)).json()

    ids = {item["id"] for item in by_text(body).values()}
    matching_order = body["matching_order"]
    assert isinstance(matching_order, list)
    assert set(matching_order) == ids
    assert again["matching_order"] == body["matching_order"] == active["matching_order"]


async def test_a_deleted_word_drops_out_of_the_session_without_breaking_it(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user_id = await signed_in_user(client)
    items = [await ready_item(db_session, user_id, word) for word in ("a1", "a2", "a3")]
    body = await started(client, headers)
    await db_session.execute(delete(UserVocabularyItem).where(UserVocabularyItem.id == items[1].id))
    await db_session.flush()

    after = (await client.get(f"{STUDY_URL}/{body['id']}", headers=headers)).json()
    complete = await client.post(f"{STUDY_URL}/{body['id']}/complete", headers=headers)

    assert {item["id"] for item in after["items"]} == {str(items[0].id), str(items[2].id)}
    assert complete.status_code == 200
    assert complete.json()["studied_count"] == 2
