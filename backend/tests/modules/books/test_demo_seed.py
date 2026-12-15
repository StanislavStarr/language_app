from app.modules.books.demo_seed import DemoBookSeeder
from app.modules.books.enums import BookErrorCode, BookStatus
from app.modules.books.models import Book, BookCover, BookParagraph, BookUpload
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.fakes.nlp import FakeTextAnalyzer
from tests.modules.books.parsers.book_builders import EpubCover, build_epub, english_paragraphs
from tests.modules.books.parsers.cover_images import image_bytes

ALICE = build_epub(
    [("CHAPTER I", english_paragraphs(4)), ("CHAPTER II", english_paragraphs(4, 2))],
    metadata=("Alice", "Lewis Carroll"),
)
OZ = build_epub([("Chapter I", english_paragraphs(5, 1))], metadata=("Oz", "L. Frank Baum"))
RUSSIAN = build_epub(
    [("Глава", ["Это был ясный холодный апрельский день, и часы пробили тринадцать раз."] * 8)],
    metadata=("Книга", "Автор"),
)


async def demo_books(session: AsyncSession) -> list[Book]:
    return list(await session.scalars(select(Book).where(Book.owner_user_id.is_(None))))


async def test_demo_books_are_created_ready_and_owned_by_nobody(db_session: AsyncSession) -> None:
    result = await DemoBookSeeder(db_session, FakeTextAnalyzer()).seed([ALICE, OZ])

    books = await demo_books(db_session)
    assert sorted(result.created) == ["Alice", "Oz"]
    assert result.skipped == [] and result.failed == []
    assert {(book.title, book.author, book.status) for book in books} == {
        ("Alice", "Lewis Carroll", BookStatus.READY),
        ("Oz", "L. Frank Baum", BookStatus.READY),
    }
    assert await db_session.scalar(select(func.count()).select_from(BookUpload)) == 0
    assert await db_session.scalar(select(func.count()).select_from(BookParagraph)) == 13


async def test_seeding_again_changes_nothing(db_session: AsyncSession) -> None:
    seeder = DemoBookSeeder(db_session, FakeTextAnalyzer())
    await seeder.seed([ALICE, OZ])
    before = await db_session.scalar(select(func.count()).select_from(BookParagraph))

    result = await seeder.seed([ALICE, OZ])

    assert result.created == [] and sorted(result.skipped) == ["Alice", "Oz"]
    assert len(await demo_books(db_session)) == 2
    assert await db_session.scalar(select(func.count()).select_from(BookParagraph)) == before


async def test_a_book_that_cannot_be_processed_is_reported_and_retried_next_time(
    db_session: AsyncSession,
) -> None:
    seeder = DemoBookSeeder(db_session, FakeTextAnalyzer())

    first = await seeder.seed([RUSSIAN, ALICE])
    second = await seeder.seed([RUSSIAN])

    assert len(first.failed) == 1
    assert first.created == ["Alice"]
    broken = [b for b in await demo_books(db_session) if b.status == BookStatus.FAILED]
    assert [b.error_code for b in broken] == [BookErrorCode.NOT_ENGLISH]
    assert len(second.failed) == 1
    assert len(await demo_books(db_session)) == 2


async def test_a_demo_book_seeded_before_covers_existed_gets_its_cover_on_the_next_run(
    db_session: AsyncSession,
) -> None:
    with_cover = build_epub(
        [("Chapter I", english_paragraphs(5, 1))],
        metadata=("Oz", "L. Frank Baum"),
        cover=EpubCover(image_bytes((600, 900))),
    )
    seeder = DemoBookSeeder(db_session, FakeTextAnalyzer())
    await seeder.seed([with_cover])
    book = (await demo_books(db_session))[0]
    book.has_cover = False
    await db_session.execute(delete(BookCover))
    await db_session.flush()

    result = await seeder.seed([with_cover])

    assert result.skipped == ["Oz"]
    refreshed = (await demo_books(db_session))[0]
    await db_session.refresh(refreshed)
    assert refreshed.has_cover is True
    assert await db_session.scalar(select(func.count()).select_from(BookCover)) == 1


async def test_a_demo_book_without_a_cover_in_its_file_stays_without_one(
    db_session: AsyncSession,
) -> None:
    seeder = DemoBookSeeder(db_session, FakeTextAnalyzer())
    await seeder.seed([OZ])

    await seeder.seed([OZ])

    assert (await demo_books(db_session))[0].has_cover is False
