import httpx

from app.core.config import Settings
from app.integrations.telegram.bot_api import TelegramBotApi


def build_telegram_api(settings: Settings, http_client: httpx.AsyncClient) -> TelegramBotApi | None:
    if settings.telegram_bot_token is None:
        return None
    return TelegramBotApi(http_client, settings.telegram_bot_token.get_secret_value())
