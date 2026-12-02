from collections.abc import Sequence
from typing import Protocol
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.embeddings.provider import EmbeddingProvider
from app.modules.book_qa.chunker import Chunk, SourceParagraph, chunk_book
from app.modules.book_qa.constants import MAX_EMBEDDED_CHARS
from app.modules.book_qa.repository import ChunkRepository, ChunkRow


class ParagraphSource(Protocol):
    async def paragraphs(self, book_id: UUID) -> Sequence[SourceParagraph]: ...


class BookIndexer:
    def __init__(
        self,
        source: ParagraphSource,
        repository: ChunkRepository,
        embeddings: EmbeddingProvider,
    ) -> None:
        self._source = source
        self._repository = repository
        self._embeddings = embeddings

    async def chunk(self, book_id: UUID) -> list[Chunk]:
        return chunk_book(await self._source.paragraphs(book_id))

    async def embed(self, book_id: UUID, chunks: Sequence[Chunk]) -> list[ChunkRow]:
        vectors = await self._embeddings.embed([embedded_text(chunk) for chunk in chunks])
        return [
            ChunkRow(
                book_id=book_id,
                chapter_id=chunk.chapter_id,
                start_position=chunk.start_position,
                end_position=chunk.end_position,
                text=chunk.text,
                embedding=vector,
            )
            for chunk, vector in zip(chunks, vectors, strict=True)
        ]

    async def store(self, book_id: UUID, rows: Sequence[ChunkRow]) -> None:
        await self._repository.replace_chunks(book_id, rows)

    async def index(self, book_id: UUID) -> int:
        rows = await self.embed(book_id, await self.chunk(book_id))
        await self.store(book_id, rows)
        return len(rows)


def build_book_indexer(
    session: AsyncSession, source: ParagraphSource, embeddings: EmbeddingProvider | None
) -> BookIndexer | None:
    if embeddings is None:
        return None
    return BookIndexer(source, ChunkRepository(session), embeddings)


def embedded_text(chunk: Chunk) -> str:
    return chunk.text[:MAX_EMBEDDED_CHARS]
