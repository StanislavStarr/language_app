from collections.abc import Sequence
from uuid import UUID, uuid4

from app.modules.book_qa.repository import ChunkRepository, ChunkRow
from app.modules.books.enums import BookFormat, BookStatus
from app.modules.books.models import Book, BookChapter, ReadingProgress
from sqlalchemy.ext.asyncio import AsyncSession
from tests.fakes.embeddings import fake_vector


async def new_book(  # noqa: PLR0913
    session: AsyncSession,
    chunks: Sequence[tuple[int, str]],
    *,
    owner: UUID | None = None,
    status: BookStatus = BookStatus.READY,
    chapter_title: str = "One",
    title: str = "b",
) -> UUID:
    book = Book(
        owner_user_id=owner,
        title=title,
        format=BookFormat.TXT,
        status=status,
        file_sha256=uuid4().hex.ljust(64, "0"),
        paragraph_count=1000,
    )
    session.add(book)
    await session.flush()
    chapter = BookChapter(book_id=book.id, chapter_index=0, title=chapter_title)
    session.add(chapter)
    await session.flush()
    await ChunkRepository(session).replace_chunks(
        book.id,
        [
            ChunkRow(
                book_id=book.id,
                chapter_id=chapter.id,
                start_position=end - 1,
                end_position=end,
                text=text,
                embedding=fake_vector(text),
            )
            for end, text in chunks
        ],
    )
    return book.id


async def read_up_to(session: AsyncSession, user_id: UUID, book_id: UUID, position: int) -> None:
    session.add(ReadingProgress(user_id=user_id, book_id=book_id, paragraph_position=position))
    await session.flush()
