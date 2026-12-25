import asyncio
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol
from uuid import UUID, uuid4

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.books.book_file import BookFile, inspect_book_file, title_from_filename
from app.modules.books.constants import MAX_BOOKS_PER_USER
from app.modules.books.enums import BookStatus
from app.modules.books.exceptions import (
    BookCoverNotFoundError,
    BookLimitReachedError,
    BookNotFoundError,
    DemoBookReadOnlyError,
)
from app.modules.books.models import Book, BookUpload
from app.modules.books.progress import progress_percent
from app.modules.books.repository import BookRepository
from app.modules.books.schemas import BookResponse
from app.modules.events.enums import EventName
from app.modules.events.recorder import EventRecorder
from app.modules.usage.ai_choice import is_premium
from app.modules.usage.enums import UsageKind
from app.modules.usage.exceptions import UsageLimitExceededError
from app.modules.usage.service import UsageService
from app.modules.users.models import User

DEMO_BOOKS_ALLOWANCE = 10
LIST_LIMIT = MAX_BOOKS_PER_USER + DEMO_BOOKS_ALLOWANCE


class BookScheduling(Protocol):
    async def schedule_parse(self, book_id: UUID) -> None: ...

    async def schedule_index(self, book_id: UUID) -> bool: ...


class ChunkPresence(Protocol):
    async def has_chunks(self, book_id: UUID) -> bool: ...


@dataclass(frozen=True, slots=True)
class BookCollaborators:
    usage: UsageService
    scheduler: BookScheduling
    events: EventRecorder
    chunks: ChunkPresence


@dataclass(frozen=True, slots=True)
class UploadResult:
    book: BookResponse
    created: bool


def _reading_state(
    states: dict[UUID, tuple[int, datetime]], book: Book
) -> tuple[int, datetime | None]:
    state = states.get(book.id)
    return (0, None) if state is None else state


def to_response(book: Book, paragraph_position: int, last_read_at: datetime | None) -> BookResponse:
    return BookResponse(
        id=book.id,
        title=book.title,
        author=book.author,
        format=book.format,
        status=book.status,
        error_code=book.error_code,
        chapter_count=book.chapter_count,
        paragraph_count=book.paragraph_count,
        word_count=book.word_count,
        has_cover=book.has_cover,
        is_demo=book.owner_user_id is None,
        paragraph_position=paragraph_position,
        progress_percent=progress_percent(paragraph_position, book.paragraph_count),
        last_read_at=last_read_at,
    )


class BookService:
    def __init__(
        self,
        session: AsyncSession,
        repository: BookRepository,
        collaborators: BookCollaborators,
    ) -> None:
        self._session = session
        self._repository = repository
        self._usage = collaborators.usage
        self._scheduler = collaborators.scheduler
        self._events = collaborators.events
        self._chunks = collaborators.chunks

    async def upload_book(self, user: User, file: BookFile) -> UploadResult:
        user_id = user.id
        inspected = await asyncio.to_thread(inspect_book_file, file)
        await self._repository.lock_user_uploads(user_id)
        existing = await self._repository.find_by_hash(user_id, inspected.sha256)
        if existing is not None:
            return await self._existing_upload(user_id, existing)
        if await self._repository.count_owned(user_id) >= MAX_BOOKS_PER_USER:
            raise BookLimitReachedError(MAX_BOOKS_PER_USER)
        book = Book(
            id=uuid4(),
            owner_user_id=user_id,
            title=title_from_filename(file.filename),
            format=inspected.book_format,
            file_sha256=inspected.sha256,
        )
        self._repository.add(book, BookUpload(book_id=book.id, content=file.content))
        try:
            await self._session.flush()
            await self._usage.consume(user_id, user.plan, UsageKind.BOOK_UPLOAD)
        except UsageLimitExceededError:
            await self._session.rollback()
            raise
        except IntegrityError:
            await self._session.rollback()
            raced = await self._repository.find_by_hash(user_id, inspected.sha256)
            if raced is None:
                raise
            return await self._existing_upload(user_id, raced)
        await self._scheduler.schedule_parse(book.id)
        await self._events.record(user_id, EventName.BOOK_UPLOADED, {"book_id": str(book.id)})
        return UploadResult(to_response(book, 0, None), created=True)

    async def _existing_upload(self, user_id: UUID, book: Book) -> UploadResult:
        return UploadResult(await self._with_progress(user_id, book), created=False)

    async def list_books(self, user_id: UUID) -> list[BookResponse]:
        books = await self._repository.list_visible(user_id, LIST_LIMIT)
        states = await self._repository.reading_states(user_id, [book.id for book in books])
        return [to_response(book, *_reading_state(states, book)) for book in books]

    async def get_book(self, user: User, book_id: UUID) -> BookResponse:
        book = await self._require_visible(user.id, book_id)
        await self._index_for_subscriber(user, book)
        return await self._with_progress(user.id, book)

    async def _index_for_subscriber(self, user: User, book: Book) -> None:
        if not is_premium(user.plan) or book.status != BookStatus.READY:
            return
        if book.owner_user_id != user.id or book.paragraph_count == 0:
            return
        if await self._chunks.has_chunks(book.id):
            return
        locked = await self._repository.get_owned_for_update(book.id, user.id)
        if (
            locked is None
            or locked.status != BookStatus.READY
            or await self._chunks.has_chunks(book.id)
        ):
            await self._session.rollback()
            return
        locked.status = BookStatus.INDEXING
        await self._session.commit()
        if not await self._scheduler.schedule_index(book.id):
            await self._back_to_ready(book.id, user.id)

    async def _back_to_ready(self, book_id: UUID, user_id: UUID) -> None:
        locked = await self._repository.get_owned_for_update(book_id, user_id)
        if locked is not None and locked.status == BookStatus.INDEXING:
            locked.status = BookStatus.READY
        await self._session.commit()

    async def get_cover(self, user_id: UUID, book_id: UUID) -> bytes:
        book = await self._require_visible(user_id, book_id)
        cover = await self._repository.get_cover(book.id) if book.has_cover else None
        if cover is None:
            raise BookCoverNotFoundError(book_id)
        return cover

    async def _with_progress(self, user_id: UUID, book: Book) -> BookResponse:
        states = await self._repository.reading_states(user_id, [book.id])
        return to_response(book, *_reading_state(states, book))

    async def delete_book(self, user_id: UUID, book_id: UUID) -> None:
        book = await self._require_visible(user_id, book_id)
        if book.owner_user_id is None:
            raise DemoBookReadOnlyError
        await self._repository.delete(book)
        await self._session.commit()

    async def _require_visible(self, user_id: UUID, book_id: UUID) -> Book:
        book = await self._repository.get_visible(book_id, user_id)
        if book is None:
            raise BookNotFoundError(book_id)
        return book
