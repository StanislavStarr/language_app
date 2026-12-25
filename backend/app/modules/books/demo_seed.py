import asyncio
import hashlib
from collections.abc import Sequence
from dataclasses import dataclass, field
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.embeddings.provider import EmbeddingProvider
from app.integrations.nlp.provider import TextAnalyzer
from app.modules.book_qa.indexer import build_book_indexer
from app.modules.books.book_file import BookFile, detect_format, title_from_filename
from app.modules.books.enums import BookStatus
from app.modules.books.models import Book, BookUpload
from app.modules.books.parsers.parse_book import extract_cover
from app.modules.books.processing import BookProcessing, ProcessingCollaborators
from app.modules.books.processing_repository import BookProcessingRepository
from app.modules.books.repository import BookRepository
from app.modules.books.text_source import BookParagraphSource
from app.modules.events.recorder import EventRecorder


@dataclass(slots=True)
class SeedResult:
    created: list[str] = field(default_factory=list)
    skipped: list[str] = field(default_factory=list)
    failed: list[str] = field(default_factory=list)


class InlineIndexing:
    def __init__(self) -> None:
        self.book_ids: list[UUID] = []

    async def schedule_index(self, book_id: UUID) -> bool:
        self.book_ids.append(book_id)
        return True


class DemoBookSeeder:
    def __init__(
        self,
        session: AsyncSession,
        analyzer: TextAnalyzer,
        embeddings: EmbeddingProvider | None = None,
    ) -> None:
        self._session = session
        self._embeddings = embeddings
        self._books = BookRepository(session)
        self._analyzer = analyzer

    async def seed(self, epubs: Sequence[bytes]) -> SeedResult:
        result = SeedResult()
        for content in epubs:
            book_id = await self._ensure_book(content)
            book = await self._session.get_one(Book, book_id, populate_existing=True)
            if book.status == BookStatus.READY:
                await self._add_missing_cover(book, content)
                result.skipped.append(book.title)
                continue
            await self._process(book_id)
            book = await self._session.get_one(Book, book_id, populate_existing=True)
            target = result.created if book.status == BookStatus.READY else result.failed
            target.append(book.title)
        return result

    async def _add_missing_cover(self, book: Book, content: bytes) -> None:
        if book.has_cover:
            return
        cover = await asyncio.to_thread(extract_cover, content, book.format)
        if cover is None:
            return
        await BookProcessingRepository(self._session).replace_cover(book.id, cover)
        book.has_cover = True
        await self._session.commit()

    async def _ensure_book(self, content: bytes) -> UUID:
        digest = hashlib.sha256(content).hexdigest()
        existing = await self._books.find_demo_by_hash(digest)
        if existing is not None:
            return existing.id
        book_format = detect_format(BookFile("demo.epub", content))
        book = Book(
            id=uuid4(),
            owner_user_id=None,
            title=title_from_filename("demo.epub"),
            format=book_format,
            file_sha256=digest,
        )
        self._session.add(book)
        self._session.add(BookUpload(book_id=book.id, content=content))
        await self._session.commit()
        return book.id

    async def _process(self, book_id: UUID) -> None:
        indexing = InlineIndexing()
        indexer = build_book_indexer(
            self._session, BookParagraphSource(self._session), self._embeddings
        )
        processing = BookProcessing(
            self._session,
            BookProcessingRepository(self._session),
            self._analyzer,
            ProcessingCollaborators(indexing, EventRecorder(self._session), indexer),
        )
        await processing.parse(book_id)
        for indexed_id in indexing.book_ids:
            await processing.index(indexed_id)
