WELCOME = (
    "Привет! Это поддержка Riletta. Напиши вопрос или пришли скриншот. "
    "Сообщение увидит оператор поддержки."
)
UNSUPPORTED_CONTENT = "Пришли вопрос текстом или скриншотом."
CLOSED = "Обращение закрыто. Для нового вопроса просто напиши сюда."
RELAY_FAILED = "Не удалось передать вопрос поддержке. Пожалуйста, попробуй позже."  # noqa: RUF001
OPERATOR_ACTION_FAILED = "Действие не выполнено: Telegram отклонил запрос."


def ticket_topic_name(number: int) -> str:
    return f"Обращение №{number}"


def ticket_accepted(number: int) -> str:
    return f"Принято! Ответ по обращению №{number} придёт в этот чат."
