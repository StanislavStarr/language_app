from typing import Annotated

from fastapi import Depends

from app.core.database import SessionDep
from app.modules.book_qa.repository import ChunkRepository
from app.modules.books.bookmark_repository import BookmarkRepository
from app.modules.books.bookmark_service import BookmarkService
from app.modules.books.indexed_chunks import IndexedChunks
from app.modules.books.reader import ReaderService
from app.modules.books.reader_repository import ReaderRepository
from app.modules.books.repository import BookRepository
from app.modules.books.scheduler import BookScheduler
from app.modules.books.service import BookCollaborators, BookService
from app.modules.events.recorder import EventRecorder
from app.modules.usage.dependencies import UsageServiceDep


def get_book_scheduler() -> BookScheduler:
    return BookScheduler()


def get_book_service(
    session: SessionDep,
    usage: UsageServiceDep,
    scheduler: Annotated[BookScheduler, Depends(get_book_scheduler)],
) -> BookService:
    return BookService(
        session,
        BookRepository(session),
        BookCollaborators(
            usage, scheduler, EventRecorder(session), IndexedChunks(ChunkRepository(session))
        ),
    )


type BookServiceDep = Annotated[BookService, Depends(get_book_service)]


def get_reader_service(session: SessionDep) -> ReaderService:
    return ReaderService(session, BookRepository(session), ReaderRepository(session))


type ReaderServiceDep = Annotated[ReaderService, Depends(get_reader_service)]


def get_bookmark_service(session: SessionDep) -> BookmarkService:
    return BookmarkService(
        session, BookRepository(session), ReaderRepository(session), BookmarkRepository(session)
    )


type BookmarkServiceDep = Annotated[BookmarkService, Depends(get_bookmark_service)]
