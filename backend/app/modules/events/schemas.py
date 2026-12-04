import re
from typing import Self

from pydantic import BaseModel, Field, model_validator

from app.modules.events.constants import (
    CLIENT_EVENT_PAYLOAD_KEYS,
    CLIENT_PAYLOAD_FLAGS,
    CLIENT_PAYLOAD_PATTERNS,
    MAX_BATCH_SIZE,
)
from app.modules.events.enums import EventName

type PayloadValue = str | int | bool


def valid_value(key: str, value: PayloadValue) -> bool:
    if key in CLIENT_PAYLOAD_FLAGS:
        return isinstance(value, bool)
    pattern = CLIENT_PAYLOAD_PATTERNS[key]
    return isinstance(value, str) and re.fullmatch(pattern, value) is not None


class ClientEvent(BaseModel):
    name: EventName
    payload: dict[str, PayloadValue] = Field(default_factory=dict)

    @model_validator(mode="after")
    def check_allowed(self) -> Self:
        allowed = CLIENT_EVENT_PAYLOAD_KEYS.get(self.name)
        if allowed is None:
            message = f"{self.name} cannot be sent by clients"
            raise ValueError(message)
        if not set(self.payload) <= allowed:
            message = f"unexpected payload keys for {self.name}"
            raise ValueError(message)
        if not all(valid_value(key, value) for key, value in self.payload.items()):
            message = f"invalid payload value for {self.name}"
            raise ValueError(message)
        return self


class ClientEventBatch(BaseModel):
    events: list[ClientEvent] = Field(min_length=1, max_length=MAX_BATCH_SIZE)
