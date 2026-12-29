import argparse
import asyncio
import sys
from collections.abc import Sequence
from typing import Protocol

import httpx
from app.core.config import Settings, get_settings
from app.integrations.telegram.bot_api import (
    BotIdentity,
    ChatDetails,
    ChatMemberDetails,
    TelegramBotApi,
)
from app.integrations.telegram.provider import TelegramError, TelegramRejectedError

WEBHOOK_PATH = "/api/v1/support/telegram/webhook"


class SupportSetupError(Exception):
    pass


class SupportSetupApi(Protocol):
    async def get_me(self) -> BotIdentity: ...

    async def get_chat(self, chat_id: int) -> ChatDetails: ...

    async def get_chat_member(self, chat_id: int, user_id: int) -> ChatMemberDetails: ...

    async def set_webhook(self, url: str, secret_token: str) -> None: ...


def parse_arguments(arguments: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Check the support group and point the Telegram bot at the API"
    )
    parser.add_argument("base_url", help="Public API address, e.g. https://api.example.com")
    parser.add_argument("--check", action="store_true", help="Only check, do not set the webhook")
    return parser.parse_args(arguments)


def webhook_url(base_url: str) -> str:
    return base_url.rstrip("/") + WEBHOOK_PATH


async def check_support_chat(
    api: SupportSetupApi, group_id: int, owner_id: int, bot: BotIdentity
) -> str:
    if group_id > 0:
        message = (
            f"SUPPORT_GROUP_ID {group_id} is positive, so it is a user id. "
            "A group id is negative and starts with -100"
        )
        raise SupportSetupError(message)
    try:
        chat = await api.get_chat(group_id)
    except TelegramRejectedError as error:
        message = (
            f"Bot @{bot.username} cannot see group {group_id}: check SUPPORT_GROUP_ID and that "
            "this bot (the one whose token is set) is a member of the group"
        )
        raise SupportSetupError(message) from error
    if chat.type != "supergroup" or not chat.is_forum:
        message = "Enable Topics in the group settings"
        raise SupportSetupError(message)
    if chat.username or chat.active_usernames or chat.linked_chat_id:
        message = "The group must be private, without a public name or a linked channel"
        raise SupportSetupError(message)
    member = await api.get_chat_member(group_id, bot.id)
    if member.status != "administrator" or not member.can_manage_topics:
        message = "Make the bot an administrator with the Manage Topics right"
        raise SupportSetupError(message)
    owner = await api.get_chat_member(group_id, owner_id)
    if owner.status != "creator" or owner.is_anonymous:
        message = "SUPPORT_OWNER_ID must be the group owner, with anonymity turned off"
        raise SupportSetupError(message)
    return chat.title or "group"


async def configure_webhook(
    api: SupportSetupApi, settings: Settings, base_url: str, *, check_only: bool
) -> str:
    if (
        settings.telegram_webhook_secret is None
        or settings.support_group_id is None
        or settings.support_owner_id is None
    ):
        message = (
            "Set TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, SUPPORT_GROUP_ID and SUPPORT_OWNER_ID"
        )
        raise SupportSetupError(message)
    bot = await api.get_me()
    title = await check_support_chat(api, settings.support_group_id, settings.support_owner_id, bot)
    if not check_only:
        await api.set_webhook(
            webhook_url(base_url), settings.telegram_webhook_secret.get_secret_value()
        )
    action = "checked" if check_only else "webhook set"
    return f"{action}: bot @{bot.username}, group {title}\n"


async def run(base_url: str, *, check_only: bool) -> str:
    settings = get_settings()
    if settings.telegram_bot_token is None:
        message = "TELEGRAM_BOT_TOKEN is not set"
        raise SupportSetupError(message)
    async with httpx.AsyncClient() as http_client:
        api = TelegramBotApi(http_client, settings.telegram_bot_token.get_secret_value())
        return await configure_webhook(api, settings, base_url, check_only=check_only)


def main() -> None:
    options = parse_arguments()
    try:
        sys.stdout.write(asyncio.run(run(options.base_url, check_only=options.check)))
    except (SupportSetupError, TelegramError) as error:
        sys.stderr.write(f"{error or type(error).__name__}\n")
        raise SystemExit(1) from error


if __name__ == "__main__":
    main()
