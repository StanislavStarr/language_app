from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.modules.book_series.constants import SERIES_TITLE_MAX_LENGTH


class BookSeries(Base):
    __tablename__ = "book_series"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    owner_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("user.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(SERIES_TITLE_MAX_LENGTH))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class BookSeriesItem(Base):
    __tablename__ = "book_series_item"
    __table_args__ = (
        UniqueConstraint("owner_user_id", "book_id"),
        UniqueConstraint("series_id", "position"),
    )

    series_id: Mapped[UUID] = mapped_column(
        ForeignKey("book_series.id", ondelete="CASCADE"), primary_key=True
    )
    book_id: Mapped[UUID] = mapped_column(
        ForeignKey("book.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    owner_user_id: Mapped[UUID] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"))
    position: Mapped[int]
