from datetime import datetime

import structlog

from app.core.rate_limit import RateLimitedError, SlidingWindowRateLimiter
from app.integrations.telegram.provider import (
    TelegramApi,
    TelegramRejectedError,
    TelegramTransientError,
)
from app.modules.support import messages
from app.modules.support.config import SupportConfig
from app.modules.support.constants import (
    CLOSE_COMMAND,
    PRIVATE_CHAT,
    RELAYED_CONTENT_FIELDS,
    START_COMMAND,
    UNSUPPORTED_CONTENT_FIELDS,
)
from app.modules.support.models import SupportTicket
from app.modules.support.repository import SupportRepository
from app.modules.support.schemas import TelegramMessage

logger = structlog.get_logger()


class SupportRelay:
    def __init__(
        self,
        repository: SupportRepository,
        telegram: TelegramApi,
        limiter: SlidingWindowRateLimiter,
        config: SupportConfig,
    ) -> None:
        self._repository = repository
        self._telegram = telegram
        self._limiter = limiter
        self._config = config

    async def relay(self, message: TelegramMessage, now: datetime) -> None:
        if message.chat.id == self._config.group_id:
            await self._relay_group_message(message)
        elif self._is_private_message(message):
            await self._relay_user_message(message, now)

    def _is_private_message(self, message: TelegramMessage) -> bool:
        sender = message.sender
        return (
            message.chat.type == PRIVATE_CHAT
            and sender is not None
            and not sender.is_bot
            and sender.id == message.chat.id
            and message.sender_chat is None
        )

    async def _relay_user_message(self, message: TelegramMessage, now: datetime) -> None:
        user_id = message.chat.id
        if message.command == START_COMMAND:
            await self._telegram.send_message(user_id, messages.WELCOME)
            return
        content = message.content_fields
        if not content & RELAYED_CONTENT_FIELDS:
            if content & UNSUPPORTED_CONTENT_FIELDS:
                await self._telegram.send_message(user_id, messages.UNSUPPORTED_CONTENT)
            return
        try:
            self._limiter.acquire(user_id)
        except RateLimitedError:
            logger.warning("support_user_rate_limited")
            return
        await self._repository.lock_user(user_id)
        ticket = await self._repository.get_by_user(user_id)
        opened = ticket is None
        if ticket is None:
            ticket = await self._open_ticket(user_id, now)
        await self._transfer(message, self._config.group_id, ticket.topic_id)
        logger.info("support_message_relayed", direction="to_group", ticket_id=ticket.id)
        if opened:
            await self._acknowledge(user_id, ticket.id)

    async def _open_ticket(self, user_id: int, now: datetime) -> SupportTicket:
        ticket = SupportTicket(telegram_user_id=user_id, created_at=now)
        await self._repository.add(ticket)
        topic_id = await self._telegram.create_forum_topic(
            self._config.group_id, messages.ticket_topic_name(ticket.id)
        )
        await self._repository.assign_topic(ticket, topic_id)
        return ticket

    async def _acknowledge(self, user_id: int, ticket_id: int) -> None:
        try:
            await self._telegram.send_message(user_id, messages.ticket_accepted(ticket_id))
        except (TelegramRejectedError, TelegramTransientError):
            logger.warning("support_acknowledgement_failed", ticket_id=ticket_id)

    async def _relay_group_message(self, message: TelegramMessage) -> None:
        topic_id = message.message_thread_id
        if topic_id is None:
            return
        if message.forum_topic_closed is not None:
            await self._repository.delete_by_topic(topic_id)
            return
        sender = message.sender
        if (
            sender is None
            or sender.is_bot
            or sender.id != self._config.owner_id
            or message.sender_chat is not None
            or not message.is_topic_message
        ):
            return
        ticket = await self._repository.get_by_topic(topic_id)
        if ticket is None:
            return
        if message.command == CLOSE_COMMAND:
            await self._close_ticket(ticket, topic_id)
            return
        if message.starts_with_slash or not message.content_fields & RELAYED_CONTENT_FIELDS:
            return
        await self._transfer(message, ticket.telegram_user_id, None)
        logger.info("support_message_relayed", direction="to_user", ticket_id=ticket.id)

    async def _close_ticket(self, ticket: SupportTicket, topic_id: int) -> None:
        await self._telegram.close_forum_topic(self._config.group_id, topic_id)
        await self._repository.delete_by_topic(topic_id)
        try:
            await self._telegram.send_message(ticket.telegram_user_id, messages.CLOSED)
        except (TelegramRejectedError, TelegramTransientError):
            logger.warning("support_closing_notice_failed", ticket_id=ticket.id)

    async def _transfer(
        self, message: TelegramMessage, destination_id: int, thread_id: int | None
    ) -> None:
        if message.text is not None:
            await self._telegram.send_message(destination_id, message.text, thread_id)
            return
        await self._telegram.copy_message(
            destination_id, message.chat.id, message.message_id, thread_id
        )

    async def report_rejection(self, message: TelegramMessage) -> None:
        try:
            if message.chat.id == self._config.group_id:
                await self._telegram.send_message(
                    self._config.group_id,
                    messages.OPERATOR_ACTION_FAILED,
                    message.message_thread_id,
                )
            elif message.chat.type == PRIVATE_CHAT:
                await self._telegram.send_message(message.chat.id, messages.RELAY_FAILED)
        except (TelegramRejectedError, TelegramTransientError):
            logger.warning("support_rejection_report_failed")
