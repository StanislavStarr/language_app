from datetime import datetime
from uuid import UUID, uuid4

from pgvector.sqlalchemy import Vector
from sqlalchemy import BigInteger, Computed, ForeignKey, Index, String, func
from sqlalchemy.dialects.postgresql import JSONB, TSVECTOR
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, string_enum
from app.integrations.embeddings.provider import EMBEDDING_DIMENSIONS
from app.modules.book_qa.constants import QUESTION_MAX_LENGTH
from app.modules.book_qa.schemas import CitationData
from app.modules.users.enums import AnswerLanguage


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


class BookQuestion(Base):
    __tablename__ = "book_question"
    __table_args__ = (
        Index("ix_book_question_user_book_created", "user_id", "book_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"))
    book_id: Mapped[UUID] = mapped_column(ForeignKey("book.id", ondelete="CASCADE"), index=True)
    question: Mapped[str] = mapped_column(String(QUESTION_MAX_LENGTH))
    answer: Mapped[str]
    answer_language: Mapped[AnswerLanguage] = mapped_column(
        string_enum(AnswerLanguage, "answer_language", 16)
    )
    reading_position: Mapped[int]
    citations: Mapped[list[CitationData]] = mapped_column(JSONB, server_default="[]")
    found_in_text: Mapped[bool]
    model: Mapped[str] = mapped_column(String(100))
    prompt_version: Mapped[str] = mapped_column(String(64))
    input_tokens: Mapped[int]
    output_tokens: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(server_default=func.clock_timestamp())
