from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.books.repository import BookRepository
from app.modules.books.scheduler import BookScheduler
from app.modules.books.service import BookService
from app.modules.usage.dependencies import UsageServiceDep


def get_book_scheduler() -> BookScheduler:
    return BookScheduler()


def get_book_service(
    session: SessionDep,
    usage: UsageServiceDep,
    scheduler: Annotated[BookScheduler, Depends(get_book_scheduler)],
) -> BookService:
    return BookService(session, BookRepository(session), usage, scheduler)


type BookServiceDep = Annotated[BookService, Depends(get_book_service)]
