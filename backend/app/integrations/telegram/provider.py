from typing import Protocol


class TelegramError(Exception):
    pass


class TelegramTransientError(TelegramError):
    pass


class TelegramRejectedError(TelegramError):
    pass


class TelegramApi(Protocol):
    async def send_message(self, chat_id: int, text: str, thread_id: int | None = None) -> None: ...

    async def copy_message(
        self, chat_id: int, from_chat_id: int, message_id: int, thread_id: int | None = None
    ) -> None: ...

    async def create_forum_topic(self, chat_id: int, name: str) -> int: ...

    async def close_forum_topic(self, chat_id: int, thread_id: int) -> None: ...
