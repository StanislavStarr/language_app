from dataclasses import dataclass, field

import pytest
from app.core.config import Settings
from app.integrations.telegram.bot_api import BotIdentity, ChatDetails, ChatMemberDetails
from app.integrations.telegram.provider import TelegramRejectedError
from scripts.set_support_webhook import (
    SupportSetupError,
    configure_webhook,
    parse_arguments,
    webhook_url,
)

GROUP_ID = -1001234567890
OWNER_ID = 77
BOT_ID = 900
SECRET = "w" * 20


@dataclass
class FakeSetupApi:
    chat: ChatDetails = field(
        default_factory=lambda: ChatDetails(
            id=GROUP_ID, type="supergroup", title="Поддержка", is_forum=True
        )
    )
    bot: ChatMemberDetails = field(
        default_factory=lambda: ChatMemberDetails(status="administrator", can_manage_topics=True)
    )
    owner: ChatMemberDetails = field(default_factory=lambda: ChatMemberDetails(status="creator"))
    webhooks: list[tuple[str, str]] = field(default_factory=list)
    chat_missing: bool = False

    async def get_me(self) -> BotIdentity:
        return BotIdentity(id=BOT_ID, username="riletta_support_bot")

    async def get_chat(self, chat_id: int) -> ChatDetails:
        assert chat_id == GROUP_ID
        if self.chat_missing:
            raise TelegramRejectedError("Bad Request: chat not found")
        return self.chat

    async def get_chat_member(self, chat_id: int, user_id: int) -> ChatMemberDetails:
        assert chat_id == GROUP_ID
        return self.bot if user_id == BOT_ID else self.owner

    async def set_webhook(self, url: str, secret_token: str) -> None:
        self.webhooks.append((url, secret_token))


def make_settings() -> Settings:
    return Settings(
        telegram_bot_token="123456:token",  # noqa: S106
        telegram_webhook_secret=SECRET,
        support_group_id=GROUP_ID,
        support_owner_id=OWNER_ID,
    )


async def test_a_valid_group_gets_the_webhook_with_the_secret() -> None:
    api = FakeSetupApi()

    report = await configure_webhook(
        api, make_settings(), "https://api.example.com/", check_only=False
    )

    assert api.webhooks == [("https://api.example.com/api/v1/support/telegram/webhook", SECRET)]
    assert "webhook set" in report
    assert SECRET not in report


async def test_check_only_does_not_touch_the_webhook() -> None:
    api = FakeSetupApi()

    report = await configure_webhook(
        api, make_settings(), "https://api.example.com", check_only=True
    )

    assert api.webhooks == []
    assert report.startswith("checked")


def forum_chat(**changes: object) -> ChatDetails:
    return ChatDetails.model_validate(
        {"id": GROUP_ID, "type": "supergroup", "is_forum": True, **changes}
    )


@pytest.mark.parametrize(
    ("api", "expected"),
    [
        (FakeSetupApi(chat=forum_chat(is_forum=False)), "Topics"),
        (FakeSetupApi(chat=forum_chat(type="group")), "Topics"),
        (FakeSetupApi(chat=forum_chat(username="open")), "private"),
        (FakeSetupApi(chat=forum_chat(linked_chat_id=5)), "private"),
        (FakeSetupApi(bot=ChatMemberDetails(status="member")), "Manage Topics"),
        (
            FakeSetupApi(bot=ChatMemberDetails(status="administrator", can_manage_topics=False)),
            "Manage Topics",
        ),
        (FakeSetupApi(owner=ChatMemberDetails(status="administrator")), "group owner"),
        (FakeSetupApi(owner=ChatMemberDetails(status="creator", is_anonymous=True)), "anonymity"),
    ],
)
async def test_a_misconfigured_group_is_refused_and_no_webhook_is_set(
    api: FakeSetupApi, expected: str
) -> None:
    with pytest.raises(SupportSetupError, match=expected):
        await configure_webhook(api, make_settings(), "https://api.example.com", check_only=False)

    assert api.webhooks == []


async def test_an_unseen_group_names_the_bot_and_the_group_id() -> None:
    api = FakeSetupApi(chat_missing=True)

    with pytest.raises(
        SupportSetupError, match="@riletta_support_bot cannot see group -1001234567890"
    ):
        await configure_webhook(api, make_settings(), "https://api.example.com", check_only=False)

    assert api.webhooks == []


async def test_a_positive_group_id_is_explained_as_a_user_id() -> None:
    settings = Settings(
        telegram_bot_token="123456:token",  # noqa: S106
        telegram_webhook_secret=SECRET,
        support_group_id=OWNER_ID,
        support_owner_id=OWNER_ID,
    )

    with pytest.raises(SupportSetupError, match="is positive, so it is a user id"):
        await configure_webhook(
            FakeSetupApi(), settings, "https://api.example.com", check_only=True
        )


async def test_incomplete_settings_are_refused() -> None:
    settings = Settings(
        telegram_bot_token=None,
        telegram_webhook_secret=None,
        support_group_id=None,
        support_owner_id=None,
    )

    with pytest.raises(SupportSetupError, match="SUPPORT_GROUP_ID"):
        await configure_webhook(
            FakeSetupApi(), settings, "https://api.example.com", check_only=False
        )


def test_the_webhook_url_is_the_api_path_without_a_double_slash() -> None:
    assert webhook_url("https://api.example.com/") == (
        "https://api.example.com/api/v1/support/telegram/webhook"
    )


def test_the_arguments_take_the_address_and_an_optional_check_flag() -> None:
    options = parse_arguments(["https://api.example.com", "--check"])

    assert options.base_url == "https://api.example.com"
    assert options.check
