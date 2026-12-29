from pydantic import BaseModel, ConfigDict, Field, JsonValue

from app.modules.support.constants import (
    CHAT_TYPE_MAX_LENGTH,
    TELEGRAM_CAPTION_MAX_LENGTH,
    TELEGRAM_TEXT_MAX_LENGTH,
)


class TelegramUser(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: int
    is_bot: bool = False


class TelegramChat(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: int
    type: str = Field(max_length=CHAT_TYPE_MAX_LENGTH)


class TelegramMessage(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    message_id: int
    chat: TelegramChat
    sender: TelegramUser | None = Field(default=None, alias="from")
    sender_chat: TelegramChat | None = None
    message_thread_id: int | None = None
    is_topic_message: bool = False
    forum_topic_closed: JsonValue = None
    text: str | None = Field(default=None, max_length=TELEGRAM_TEXT_MAX_LENGTH)
    caption: str | None = Field(default=None, max_length=TELEGRAM_CAPTION_MAX_LENGTH)
    photo: JsonValue = None
    video: JsonValue = None
    document: JsonValue = None
    voice: JsonValue = None
    audio: JsonValue = None
    video_note: JsonValue = None
    animation: JsonValue = None
    sticker: JsonValue = None
    contact: JsonValue = None
    location: JsonValue = None
    poll: JsonValue = None

    @property
    def content_fields(self) -> frozenset[str]:
        return frozenset(name for name in self.model_fields_set if getattr(self, name) is not None)

    @property
    def command(self) -> str:
        body = (self.text or self.caption or "").strip()
        if not body:
            return ""
        return body.split(maxsplit=1)[0].split("@", 1)[0].lower()

    @property
    def starts_with_slash(self) -> bool:
        return (self.text or self.caption or "").strip().startswith("/")


class TelegramUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    update_id: int
    message: TelegramMessage | None = None
