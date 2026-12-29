import httpx
import structlog
from pydantic import BaseModel, ConfigDict, JsonValue, ValidationError

from app.integrations.telegram.provider import TelegramRejectedError, TelegramTransientError

API_ROOT = "https://api.telegram.org"
REQUEST_TIMEOUT_SECONDS = 15.0
TRANSIENT_CODES = frozenset({429, 500, 502, 503, 504})
ALREADY_CLOSED_MARKERS = ("TOPIC_NOT_MODIFIED", "TOPIC_CLOSED")

logger = structlog.get_logger()


class BotIdentity(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: int
    username: str | None = None


class ChatDetails(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: int
    type: str
    title: str | None = None
    is_forum: bool = False
    username: str | None = None
    active_usernames: list[str] | None = None
    linked_chat_id: int | None = None


class ChatMemberDetails(BaseModel):
    model_config = ConfigDict(extra="ignore")

    status: str
    can_manage_topics: bool = False
    is_anonymous: bool = False


class TelegramBotApi:
    def __init__(self, http_client: httpx.AsyncClient, token: str) -> None:
        self._http_client = http_client
        self._token = token

    async def send_message(self, chat_id: int, text: str, thread_id: int | None = None) -> None:
        await self._call("sendMessage", chat_id=chat_id, text=text, **self._thread(thread_id))

    async def copy_message(
        self, chat_id: int, from_chat_id: int, message_id: int, thread_id: int | None = None
    ) -> None:
        await self._call(
            "copyMessage",
            chat_id=chat_id,
            from_chat_id=from_chat_id,
            message_id=message_id,
            **self._thread(thread_id),
        )

    async def create_forum_topic(self, chat_id: int, name: str) -> int:
        result = await self._call("createForumTopic", chat_id=chat_id, name=name)
        thread_id = result.get("message_thread_id") if isinstance(result, dict) else None
        if not isinstance(thread_id, int):
            raise TelegramRejectedError
        return thread_id

    async def close_forum_topic(self, chat_id: int, thread_id: int) -> None:
        try:
            await self._call("closeForumTopic", chat_id=chat_id, message_thread_id=thread_id)
        except TelegramRejectedError as error:
            if not any(marker in str(error) for marker in ALREADY_CLOSED_MARKERS):
                raise

    async def get_me(self) -> BotIdentity:
        return self._parse(BotIdentity, await self._call("getMe"))

    async def get_chat(self, chat_id: int) -> ChatDetails:
        return self._parse(ChatDetails, await self._call("getChat", chat_id=chat_id))

    async def get_chat_member(self, chat_id: int, user_id: int) -> ChatMemberDetails:
        result = await self._call("getChatMember", chat_id=chat_id, user_id=user_id)
        return self._parse(ChatMemberDetails, result)

    async def set_webhook(self, url: str, secret_token: str) -> None:
        await self._call(
            "setWebhook", url=url, secret_token=secret_token, allowed_updates=["message"]
        )

    @staticmethod
    def _thread(thread_id: int | None) -> dict[str, int]:
        return {} if thread_id is None else {"message_thread_id": thread_id}

    @staticmethod
    def _parse[Model: BaseModel](model: type[Model], result: JsonValue) -> Model:
        try:
            return model.model_validate(result)
        except ValidationError as error:
            raise TelegramRejectedError from error

    async def _call(self, method: str, **arguments: JsonValue) -> JsonValue:
        url = f"{API_ROOT}/bot{self._token}/{method}"
        try:
            response = await self._http_client.post(
                url, json=arguments, timeout=REQUEST_TIMEOUT_SECONDS
            )
            body = response.json()
        except (httpx.HTTPError, ValueError) as error:
            logger.error("telegram_call_failed", method=method, reason=type(error).__name__)
            raise TelegramTransientError from None
        if isinstance(body, dict) and body.get("ok") is True:
            return body.get("result")
        code = response.status_code
        description = str(body.get("description", "")) if isinstance(body, dict) else ""
        logger.error("telegram_call_rejected", method=method, status=code)
        if code in TRANSIENT_CODES:
            raise TelegramTransientError
        raise TelegramRejectedError(description)
