import asyncio
import sys
from dataclasses import dataclass, field

from app.core.config import get_settings
from app.core.database import create_engine, create_session_factory
from app.core.models import load_all_models
from app.integrations.embeddings.factory import build_embedding_provider
from app.integrations.embeddings.provider import EmbeddingError, EmbeddingProvider
from app.modules.book_qa.indexer import build_book_indexer
from app.modules.books.enums import BookStatus
from app.modules.books.models import Book
from app.modules.books.text_source import BookParagraphSource
from app.modules.users.enums import UserPlan
from app.modules.users.models import User
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession


@dataclass(slots=True)
class ReindexResult:
    indexed: list[str] = field(default_factory=list)
    failed: list[str] = field(default_factory=list)


async def reindex_books(session: AsyncSession, embeddings: EmbeddingProvider) -> ReindexResult:
    result = ReindexResult()
    indexer = build_book_indexer(session, BookParagraphSource(session), embeddings)
    if indexer is None:
        return result
    books = await session.execute(
        select(Book.id, Book.title)
        .outerjoin(User, User.id == Book.owner_user_id)
        .where(
            Book.status == BookStatus.READY,
            or_(Book.owner_user_id.is_(None), User.plan == UserPlan.PREMIUM),
        )
        .order_by(Book.created_at)
    )
    for book_id, title in books.all():
        try:
            await indexer.index(book_id)
            await session.commit()
        except (EmbeddingError, IntegrityError):
            await session.rollback()
            result.failed.append(title)
        else:
            result.indexed.append(title)
    return result


def report(result: ReindexResult) -> str:
    return f"indexed: {result.indexed}\nfailed: {result.failed}\n"


async def run() -> ReindexResult:
    load_all_models()
    settings = get_settings()
    embeddings = build_embedding_provider(settings)
    if embeddings is None:
        message = "OPENAI_API_KEY must be set to build embeddings"
        raise SystemExit(message)
    engine = create_engine(settings.database_url)
    try:
        async with create_session_factory(engine)() as session:
            return await reindex_books(session, embeddings)
    finally:
        await engine.dispose()


def main() -> None:
    result = asyncio.run(run())
    sys.stdout.write(report(result))
    raise SystemExit(1 if result.failed else 0)


if __name__ == "__main__":
    main()
