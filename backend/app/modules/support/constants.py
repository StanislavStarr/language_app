from datetime import timedelta

SUPPORT_MESSAGES_PER_MINUTE = 10
TELEGRAM_TEXT_MAX_LENGTH = 4096
CHAT_TYPE_MAX_LENGTH = 32
TELEGRAM_CAPTION_MAX_LENGTH = 1024
WEBHOOK_SECRET_MAX_LENGTH = 256
PROCESSED_UPDATE_RETENTION = timedelta(days=2)
WEBHOOK_SECRET_HEADER = "X-Telegram-Bot-Api-Secret-Token"  # noqa: S105
CLOSE_COMMAND = "/close"
START_COMMAND = "/start"
PRIVATE_CHAT = "private"
RELAYED_CONTENT_FIELDS = frozenset(
    {"text", "photo", "video", "document", "voice", "audio", "video_note", "animation", "sticker"}
)
UNSUPPORTED_CONTENT_FIELDS = frozenset({"contact", "location", "poll"})
