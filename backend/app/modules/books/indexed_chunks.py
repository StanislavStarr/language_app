from uuid import UUID

from app.modules.book_qa.repository import ChunkRepository


class IndexedChunks:
    def __init__(self, chunks: ChunkRepository) -> None:
        self._chunks = chunks

    async def has_chunks(self, book_id: UUID) -> bool:
        return await self._chunks.exists(book_id)
