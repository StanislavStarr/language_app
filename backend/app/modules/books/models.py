from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    ARRAY,
    BigInteger,
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, string_enum
from app.modules.books.constants import (
    MAX_AUTHOR_LENGTH,
    MAX_BOOKMARK_COMMENT_LENGTH,
    MAX_TITLE_LENGTH,
)
from app.modules.books.enums import BookErrorCode, BookFormat, BookStatus


class Book(Base):
    __tablename__ = "book"
    __table_args__ = (
        UniqueConstraint("owner_user_id", "file_sha256"),
        Index(
            "uq_book_file_sha256_demo",
            "file_sha256",
            unique=True,
            postgresql_where=text("owner_user_id IS NULL"),
        ),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    owner_user_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("user.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(MAX_TITLE_LENGTH))
    author: Mapped[str | None] = mapped_column(String(MAX_AUTHOR_LENGTH))
    format: Mapped[BookFormat] = mapped_column(string_enum(BookFormat, "book_format", 8))
    status: Mapped[BookStatus] = mapped_column(
        string_enum(BookStatus, "book_status", 16), default=BookStatus.UPLOADED
    )
    error_code: Mapped[BookErrorCode | None] = mapped_column(
        string_enum(BookErrorCode, "book_error_code", 32)
    )
    file_sha256: Mapped[str] = mapped_column(String(64))
    chapter_count: Mapped[int] = mapped_column(server_default="0", default=0)
    paragraph_count: Mapped[int] = mapped_column(server_default="0", default=0)
    word_count: Mapped[int] = mapped_column(server_default="0", default=0)
    has_cover: Mapped[bool] = mapped_column(server_default="false", default=False)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())


class BookUpload(Base):
    __tablename__ = "book_upload"

    book_id: Mapped[UUID] = mapped_column(
        ForeignKey("book.id", ondelete="CASCADE"), primary_key=True
    )
    content: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class BookCover(Base):
    __tablename__ = "book_cover"

    book_id: Mapped[UUID] = mapped_column(
        ForeignKey("book.id", ondelete="CASCADE"), primary_key=True
    )
    content: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class BookChapter(Base):
    __tablename__ = "book_chapter"
    __table_args__ = (UniqueConstraint("book_id", "chapter_index"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    book_id: Mapped[UUID] = mapped_column(ForeignKey("book.id", ondelete="CASCADE"))
    chapter_index: Mapped[int]
    title: Mapped[str]


class BookParagraph(Base):
    __tablename__ = "book_paragraph"
    __table_args__ = (UniqueConstraint("book_id", "position"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    book_id: Mapped[UUID] = mapped_column(ForeignKey("book.id", ondelete="CASCADE"))
    chapter_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("book_chapter.id", ondelete="CASCADE"), index=True
    )
    position: Mapped[int]
    text: Mapped[str]
    sentence_spans: Mapped[list[int]] = mapped_column(ARRAY(Integer), server_default="{}")


class ReadingProgress(Base):
    __tablename__ = "reading_progress"

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("user.id", ondelete="CASCADE"), primary_key=True
    )
    book_id: Mapped[UUID] = mapped_column(
        ForeignKey("book.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    paragraph_position: Mapped[int]
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())


class Bookmark(Base):
    __tablename__ = "bookmark"
    __table_args__ = (
        Index("ix_bookmark_user_id_book_id", "user_id", "book_id"),
        Index("ix_bookmark_paragraph_id", "paragraph_id"),
        CheckConstraint("char_start >= 0 AND char_end > char_start", name="span"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"))
    book_id: Mapped[UUID] = mapped_column(ForeignKey("book.id", ondelete="CASCADE"))
    paragraph_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("book_paragraph.id", ondelete="CASCADE")
    )
    char_start: Mapped[int]
    char_end: Mapped[int]
    comment: Mapped[str | None] = mapped_column(String(MAX_BOOKMARK_COMMENT_LENGTH))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())
