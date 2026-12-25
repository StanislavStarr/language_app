from uuid import UUID

from app.modules.books.enums import BookFormat
from app.modules.books.models import Book, BookUpload
from app.modules.books.processing import BookProcessing, IndexScheduling, ProcessingCollaborators
from app.modules.books.processing_repository import BookProcessingRepository
from app.modules.events.recorder import EventRecorder
from sqlalchemy.ext.asyncio import AsyncSession
from tests.fakes.nlp import FakeTextAnalyzer
from tests.fakes.scheduler import RecordingBookScheduler


async def stored_book(
    session: AsyncSession, content: bytes, book_format: BookFormat, owner: UUID
) -> UUID:
    book = Book(
        owner_user_id=owner,
        title="upload",
        format=book_format,
        file_sha256=f"{len(content):064d}"[-64:],
    )
    session.add(book)
    await session.flush()
    session.add(BookUpload(book_id=book.id, content=content))
    await session.flush()
    return book.id


class FixedSubscription:
    def __init__(self, subscribed: bool) -> None:
        self._subscribed = subscribed

    async def has_subscription(self, _user_id: UUID) -> bool:
        return self._subscribed


def processing_for(
    session: AsyncSession,
    scheduler: IndexScheduling | None = None,
    *,
    owner_subscribed: bool = True,
) -> tuple[BookProcessing, RecordingBookScheduler]:
    recorder = RecordingBookScheduler()
    owners = FixedSubscription(owner_subscribed)
    service = BookProcessing(
        session,
        BookProcessingRepository(session),
        FakeTextAnalyzer(),
        ProcessingCollaborators(scheduler or recorder, EventRecorder(session), owners=owners),
    )
    return service, recorder
