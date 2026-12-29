from app.integrations.telegram.provider import TelegramRejectedError, TelegramTransientError
from httpx import AsyncClient
from tests.fakes.telegram import FakeTelegramApi, TelegramCall
from tests.modules.support.conftest import GROUP_ID, deliver, user_update

USER = 5012
OTHER_USER = 6021


def ticket_number(call: TelegramCall) -> int:
    assert call.topic_name is not None
    return int(call.topic_name.removeprefix("Обращение №"))


async def test_start_greets_the_user_without_opening_a_topic(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    response = await deliver(client, user_update(1, USER, "/start"))

    assert response.status_code == 204
    assert [call.method for call in telegram.calls] == ["send_message"]
    assert "Это поддержка Riletta" in str(telegram.texts_to(USER)[0])


async def test_the_first_question_opens_a_numbered_topic_and_is_acknowledged(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    await deliver(client, user_update(1, USER, "Не открывается перевод"))  # noqa: RUF001

    created = [call for call in telegram.calls if call.method == "create_forum_topic"]
    assert len(created) == 1
    number = ticket_number(created[0])
    assert telegram.texts_to(GROUP_ID, 500) == ["Не открывается перевод"]  # noqa: RUF001
    assert telegram.texts_to(USER) == [f"Принято! Ответ по обращению №{number} придёт в этот чат."]


async def test_follow_up_messages_go_to_the_same_topic_without_another_acknowledgement(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    await deliver(client, user_update(1, USER, "Первое"))
    await deliver(client, user_update(2, USER, None, photo=[{"file_id": "f"}]))
    await deliver(client, user_update(3, USER, "Третье"))

    assert len([c for c in telegram.calls if c.method == "create_forum_topic"]) == 1
    assert [c.method for c in telegram.sent_to(GROUP_ID, 500)] == [
        "send_message",
        "copy_message",
        "send_message",
    ]
    assert len(telegram.sent_to(USER)) == 1


async def test_two_users_get_separate_topics(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    await deliver(client, user_update(1, USER, "Вопрос первого"))
    await deliver(client, user_update(2, OTHER_USER, "Вопрос второго"))

    first, second = [call for call in telegram.calls if call.method == "create_forum_topic"]
    assert ticket_number(first) != ticket_number(second)
    assert telegram.texts_to(GROUP_ID, 500) == ["Вопрос первого"]
    assert telegram.texts_to(GROUP_ID, 501) == ["Вопрос второго"]
    assert telegram.texts_to(OTHER_USER) == [
        f"Принято! Ответ по обращению №{ticket_number(second)} придёт в этот чат."
    ]


async def test_a_repeated_update_is_ignored(client: AsyncClient, telegram: FakeTelegramApi) -> None:
    update = user_update(1, USER, "Вопрос")

    await deliver(client, update)
    calls_after_first = len(telegram.calls)
    await deliver(client, update)

    assert len(telegram.calls) == calls_after_first


async def test_unsupported_content_asks_for_text_or_a_screenshot(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    await deliver(client, user_update(1, USER, None, location={"latitude": 1, "longitude": 2}))

    assert telegram.texts_to(USER) == ["Пришли вопрос текстом или скриншотом."]
    assert not [c for c in telegram.calls if c.method == "create_forum_topic"]


async def test_messages_from_bots_and_group_chats_are_ignored(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    bot = user_update(1, USER)
    bot["message"]["from"]["is_bot"] = True
    other_chat = user_update(2, USER)
    other_chat["message"]["chat"]["type"] = "group"
    other_chat["message"]["chat"]["id"] = -42

    await deliver(client, bot)
    await deliver(client, other_chat)

    assert telegram.calls == []


async def test_flooding_is_dropped_without_affecting_other_users(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    for number in range(1, 16):
        await deliver(client, user_update(number, USER, f"Сообщение {number}"))
    await deliver(client, user_update(100, OTHER_USER, "Обычный вопрос"))

    relayed = telegram.texts_to(GROUP_ID, 500)
    assert len(relayed) == 10
    assert telegram.texts_to(GROUP_ID, 501) == ["Обычный вопрос"]


async def test_telegram_outage_returns_503_and_the_update_can_be_retried(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    update = user_update(1, USER, "Вопрос")
    telegram.failures.append(TelegramTransientError())

    first = await deliver(client, update)
    second = await deliver(client, update)

    assert first.status_code == 503
    assert second.status_code == 204
    assert telegram.texts_to(GROUP_ID, 500) == ["Вопрос"]
    assert len([c for c in telegram.calls if c.method == "create_forum_topic"]) == 1


async def test_a_rejected_relay_tells_the_user_and_is_not_retried(
    client: AsyncClient, telegram: FakeTelegramApi
) -> None:
    update = user_update(1, USER, "Вопрос")
    telegram.failures.append(TelegramRejectedError("chat not found"))

    first = await deliver(client, update)
    second = await deliver(client, update)

    assert first.status_code == 204
    assert second.status_code == 204
    assert telegram.texts_to(USER) == [
        "Не удалось передать вопрос поддержке. Пожалуйста, попробуй позже."  # noqa: RUF001
    ]
    assert telegram.texts_to(GROUP_ID, 500) == []
