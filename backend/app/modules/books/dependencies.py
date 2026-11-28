from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.books.repository import BookRepository
from app.modules.books.service import BookService
from app.modules.usage.dependencies import UsageServiceDep


def get_book_service(session: SessionDep, usage: UsageServiceDep) -> BookService:
    return BookService(session, BookRepository(session), usage)


type BookServiceDep = Annotated[BookService, Depends(get_book_service)]
