from httpx import AsyncClient
from tests.fakes.telegram import FakeTelegramApi
from tests.modules.support.conftest import (
    GROUP_ID,
    OWNER_ID,
    deliver,
    group_update,
    user_update,
)

USER = 5012
OTHER_USER = 6021
TOPIC = 500


async def open_ticket(client: AsyncClient, update_id: int = 1, user_id: int = USER) -> None:
    await deliver(client, user_update(update_id, user_id, "Вопрос"))


async def test_the_owner_reply_goes_to_the_user_of_that_topic_only(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    await open_ticket(client, 1, USER)
    await open_ticket(client, 2, OTHER_USER)

    await deliver(client, group_update(10, TOPIC + 1, "Для второго"))
    await deliver(client, group_update(11, TOPIC, "Для первого"))

    assert "Для первого" in telegram.texts_to(USER)
    assert "Для второго" not in telegram.texts_to(USER)
    assert "Для второго" in telegram.texts_to(OTHER_USER)
    assert "Для первого" not in telegram.texts_to(OTHER_USER)


async def test_attachments_are_copied_to_the_user(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    await open_ticket(client)

    await deliver(client, group_update(10, TOPIC, None, photo=[{"file_id": "f"}]))

    copies = [c for c in telegram.sent_to(USER) if c.method == "copy_message"]
    assert [c.message_id for c in copies] == [10]


async def test_commands_and_notes_stay_in_the_group(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    await open_ticket(client)
    sent_before = len(telegram.sent_to(USER))

    await deliver(client, group_update(10, TOPIC, "/note проверить слово bank"))
    await deliver(client, group_update(11, TOPIC, "/anything"))

    assert len(telegram.sent_to(USER)) == sent_before


async def test_only_the_owner_is_relayed(client: AsyncClient, telegram: FakeTelegramApi) -> None:
    await open_ticket(client)
    sent_before = len(telegram.sent_to(USER))
    from_bot = group_update(10, TOPIC, "От бота")
    from_bot["message"]["from"]["is_bot"] = True
    from_channel = group_update(11, TOPIC, "От канала")
    from_channel["message"]["sender_chat"] = {"id": -5, "type": "channel"}

    await deliver(client, group_update(12, TOPIC, "От постороннего", sender_id=OWNER_ID + 1))
    await deliver(client, from_bot)
    await deliver(client, from_channel)

    assert len(telegram.sent_to(USER)) == sent_before


async def test_messages_in_the_general_topic_and_unknown_topics_go_nowhere(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    await open_ticket(client)
    sent_before = len(telegram.calls)

    await deliver(client, group_update(10, None, "Общая тема"))
    await deliver(client, group_update(11, 9999, "Чужая тема"))

    assert len(telegram.calls) == sent_before


async def test_close_closes_the_topic_tells_the_user_and_the_next_question_opens_a_new_one(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    await open_ticket(client)

    await deliver(client, group_update(10, TOPIC, "/close"))
    await deliver(client, group_update(11, TOPIC, "Сообщение в закрытую тему"))
    await open_ticket(client, 12)

    closed = [c for c in telegram.calls if c.method == "close_forum_topic"]
    assert [(c.chat_id, c.thread_id) for c in closed] == [(GROUP_ID, TOPIC)]
    assert "Обращение закрыто. Для нового вопроса просто напиши сюда." in telegram.texts_to(USER)
    assert "Сообщение в закрытую тему" not in telegram.texts_to(USER)
    assert telegram.texts_to(GROUP_ID, TOPIC + 1) == ["Вопрос"]


async def test_a_topic_closed_in_telegram_drops_the_link(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    await open_ticket(client)
    closed = group_update(10, TOPIC, None, forum_topic_closed={})

    await deliver(client, closed)
    await deliver(client, group_update(11, TOPIC, "После закрытия"))

    assert "После закрытия" not in telegram.texts_to(USER)
