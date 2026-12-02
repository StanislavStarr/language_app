from uuid import UUID

from pgvector.sqlalchemy import Vector
from sqlalchemy import BigInteger, Computed, ForeignKey, Index
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.integrations.embeddings.provider import EMBEDDING_DIMENSIONS


class BookChunk(Base):
    __tablename__ = "book_chunk"
    __table_args__ = (
        Index("ix_book_chunk_book_id_end_position", "book_id", "end_position"),
        Index("ix_book_chunk_search_vector", "search_vector", postgresql_using="gin"),
        Index(
            "ix_book_chunk_embedding",
            "embedding",
            postgresql_using="hnsw",
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    book_id: Mapped[UUID] = mapped_column(ForeignKey("book.id", ondelete="CASCADE"))
    chapter_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("book_chapter.id", ondelete="CASCADE"), index=True
    )
    start_position: Mapped[int]
    end_position: Mapped[int]
    text: Mapped[str]
    embedding: Mapped[list[float]] = mapped_column(Vector(EMBEDDING_DIMENSIONS))
    search_vector: Mapped[str] = mapped_column(
        TSVECTOR, Computed("to_tsvector('english', text)", persisted=True)
    )
