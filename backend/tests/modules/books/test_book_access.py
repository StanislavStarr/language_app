from app.modules.books.enums import BookStatus
from app.modules.books.models import Book, BookChapter, BookParagraph, BookUpload, ReadingProgress
from app.modules.books.progress import progress_percent
from app.modules.vocabulary.enums import SourceType
from app.modules.vocabulary.models import UserVocabularyItem
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_lexeme, create_meaning
from tests.modules.books.book_samples import (
    BOOKS_URL,
    TXT,
    create_demo_book,
    new_headers,
    upload,
)
from tests.modules.vocabulary.vocabulary_api import save


async def test_the_library_lists_own_books_first_and_then_the_demo_books(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    await create_demo_book(db_session, "Demo")
    await upload(client, headers, "mine.txt", TXT)

    books = (await client.get(BOOKS_URL, headers=headers)).json()

    assert [(book["title"], book["is_demo"]) for book in books] == [("mine", False), ("Demo", True)]


async def test_books_of_other_users_are_invisible(client: AsyncClient) -> None:
    owner = await new_headers(client)
    stranger = await new_headers(client)
    created = (await upload(client, owner, "private.txt", TXT)).json()

    library = (await client.get(BOOKS_URL, headers=stranger)).json()
    direct = await client.get(f"{BOOKS_URL}/{created['id']}", headers=stranger)
    removal = await client.delete(f"{BOOKS_URL}/{created['id']}", headers=stranger)

    assert library == []
    assert (direct.status_code, removal.status_code) == (404, 404)
    assert (await client.get(f"{BOOKS_URL}/{created['id']}", headers=owner)).status_code == 200
    assert direct.json()["error"]["code"] == "book_not_found"
    assert (await client.get(f"{BOOKS_URL}/{created['id']}", headers=owner)).status_code == 200


async def test_a_demo_book_can_be_read_by_everyone(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    demo = await create_demo_book(db_session)

    response = await client.get(f"{BOOKS_URL}/{demo.id}", headers=await new_headers(client))

    assert response.status_code == 200
    assert response.json()["is_demo"] is True


async def test_the_library_reports_reading_progress(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    other = await new_headers(client)
    me = (await client.get("/api/v1/users/me", headers=headers)).json()
    demo = await create_demo_book(db_session, "Demo", paragraphs=200)
    db_session.add(ReadingProgress(user_id=me["id"], book_id=demo.id, paragraph_position=50))
    await db_session.flush()

    mine = (await client.get(BOOKS_URL, headers=headers)).json()
    theirs = (await client.get(BOOKS_URL, headers=other)).json()
    single = (await client.get(f"{BOOKS_URL}/{demo.id}", headers=headers)).json()

    assert mine[0]["progress_percent"] == 25
    assert mine[0]["paragraph_position"] == 50
    assert theirs[0]["paragraph_position"] == 0
    assert single["progress_percent"] == 25
    assert theirs[0]["progress_percent"] == 0


def test_progress_is_a_bounded_percentage() -> None:
    assert progress_percent(0, 0) == 0
    assert progress_percent(50, 200) == 25
    assert progress_percent(999, 200) == 100
    assert progress_percent(-5, 200) == 0


async def test_deleting_a_book_removes_its_text_and_keeps_the_words(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    created = (await upload(client, headers, "mine.txt", TXT)).json()
    book = await db_session.get_one(Book, created["id"])
    chapter = BookChapter(book_id=book.id, chapter_index=0, title="One")
    db_session.add(chapter)
    await db_session.flush()
    paragraph = BookParagraph(
        book_id=book.id,
        chapter_id=chapter.id,
        position=0,
        text="Hello there.",
        sentence_spans=[0, 12],
    )
    db_session.add(paragraph)
    lexeme = await create_lexeme(db_session, "hello")
    meaning = await create_meaning(db_session, lexeme, "A greeting.", 1)
    saved = (await save(client, headers, meaning.id)).json()
    item = await db_session.get_one(UserVocabularyItem, saved["id"])
    item.source_type = SourceType.BOOK
    item.book_id = book.id
    item.paragraph_id = paragraph.id
    await db_session.flush()

    response = await client.delete(f"{BOOKS_URL}/{created['id']}", headers=headers)

    assert response.status_code == 204
    assert (await client.get(f"{BOOKS_URL}/{created['id']}", headers=headers)).status_code == 404
    for model in (Book, BookUpload, BookChapter, BookParagraph):
        assert (await db_session.scalars(select(model))).all() == []
    await db_session.refresh(item)
    assert item.book_id is None
    assert item.paragraph_id is None
    assert (
        await client.get(f"/api/v1/vocabulary/{saved['id']}", headers=headers)
    ).status_code == 200


async def test_a_demo_book_cannot_be_deleted(client: AsyncClient, db_session: AsyncSession) -> None:
    demo = await create_demo_book(db_session)

    response = await client.delete(f"{BOOKS_URL}/{demo.id}", headers=await new_headers(client))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "demo_book_read_only"
    assert await db_session.get(Book, demo.id) is not None


async def test_the_library_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(BOOKS_URL)).status_code == 401


async def test_a_demo_book_that_is_not_ready_is_hidden_from_everyone(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    broken = await create_demo_book(db_session, "Broken")
    broken.status = BookStatus.FAILED
    await db_session.flush()
    headers = await new_headers(client)

    library = (await client.get(BOOKS_URL, headers=headers)).json()
    direct = await client.get(f"{BOOKS_URL}/{broken.id}", headers=headers)

    assert library == []
    assert direct.status_code == 404
