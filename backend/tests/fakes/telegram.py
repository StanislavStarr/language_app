from dataclasses import dataclass, field

from app.integrations.telegram.provider import TelegramError


@dataclass(frozen=True, slots=True)
class TelegramCall:
    method: str
    chat_id: int
    thread_id: int | None = None
    text: str | None = None
    message_id: int | None = None
    topic_name: str | None = None


@dataclass
class FakeTelegramApi:
    calls: list[TelegramCall] = field(default_factory=list)
    failures: list[TelegramError] = field(default_factory=list)
    next_topic_id: int = 500

    def _record(self, call: TelegramCall) -> None:
        if self.failures:
            raise self.failures.pop(0)
        self.calls.append(call)

    async def send_message(self, chat_id: int, text: str, thread_id: int | None = None) -> None:
        self._record(TelegramCall("send_message", chat_id, thread_id, text=text))

    async def copy_message(
        self,
        chat_id: int,
        from_chat_id: int,  # noqa: ARG002
        message_id: int,
        thread_id: int | None = None,
    ) -> None:
        self._record(TelegramCall("copy_message", chat_id, thread_id, message_id=message_id))

    async def create_forum_topic(self, chat_id: int, name: str) -> int:
        self._record(TelegramCall("create_forum_topic", chat_id, topic_name=name))
        topic_id = self.next_topic_id
        self.next_topic_id += 1
        return topic_id

    async def close_forum_topic(self, chat_id: int, thread_id: int) -> None:
        self._record(TelegramCall("close_forum_topic", chat_id, thread_id))

    def sent_to(self, chat_id: int, thread_id: int | None = None) -> list[TelegramCall]:
        return [
            call
            for call in self.calls
            if call.chat_id == chat_id
            and call.thread_id == thread_id
            and call.method in {"send_message", "copy_message"}
        ]

    def texts_to(self, chat_id: int, thread_id: int | None = None) -> list[str | None]:
        return [call.text for call in self.sent_to(chat_id, thread_id)]
