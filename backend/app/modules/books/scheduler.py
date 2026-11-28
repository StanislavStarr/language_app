from uuid import UUID

from app.core.deferral import defer_logged
from app.modules.books.jobs import parse_book_task


class BookScheduler:
    async def schedule_parse(self, book_id: UUID) -> None:
        await defer_logged(
            "book_parse_not_scheduled",
            book_id,
            lambda: parse_book_task.defer_async(book_id=str(book_id)),
        )
