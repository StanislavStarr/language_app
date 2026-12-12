from app.modules.books.enums import BookFormat, BookStatus
from app.modules.books.models import Book, BookChapter, BookParagraph, ReadingProgress
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.modules.books.book_samples import BOOKS_URL, TXT, new_headers, upload


async def readable_book(
    session: AsyncSession,
    owner: str | None,
    status: BookStatus = BookStatus.READY,
    chapters: tuple[int, ...] = (2, 3),
) -> Book:
    book = Book(
        owner_user_id=owner,
        title="Readable",
        format=BookFormat.EPUB,
        status=status,
        file_sha256=f"{owner or 'demo'}{status.value}{len(chapters)}".ljust(64, "0")[:64],
        chapter_count=len(chapters),
        paragraph_count=sum(chapters),
    )
    session.add(book)
    await session.flush()
    position = 0
    for index, size in enumerate(chapters):
        chapter = BookChapter(book_id=book.id, chapter_index=index, title=f"Chapter {index + 1}")
        session.add(chapter)
        await session.flush()
        for _ in range(size):
            session.add(
                BookParagraph(
                    book_id=book.id,
                    chapter_id=chapter.id,
                    position=position,
                    text=f"Paragraph {position}.",
                    sentence_spans=[0, 12],
                )
            )
            position += 1
    await session.flush()
    return book


async def my_id(client: AsyncClient, headers: dict[str, str]) -> str:
    return str((await client.get("/api/v1/users/me", headers=headers)).json()["id"])


async def test_the_table_of_contents_lists_chapters_with_their_first_paragraph(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    book = await readable_book(db_session, await my_id(client, headers), chapters=(2, 3, 1))

    response = await client.get(f"{BOOKS_URL}/{book.id}/toc", headers=headers)

    assert response.status_code == 200
    assert response.json() == [
        {"chapter_index": 0, "title": "Chapter 1", "start_position": 0, "paragraph_count": 2},
        {"chapter_index": 1, "title": "Chapter 2", "start_position": 2, "paragraph_count": 3},
        {"chapter_index": 2, "title": "Chapter 3", "start_position": 5, "paragraph_count": 1},
    ]


async def test_a_chapter_returns_its_paragraphs_in_order(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    book = await readable_book(db_session, await my_id(client, headers))

    body = (await client.get(f"{BOOKS_URL}/{book.id}/chapters/1", headers=headers)).json()

    assert (body["chapter_index"], body["title"]) == (1, "Chapter 2")
    assert [(p["position"], p["text"]) for p in body["paragraphs"]] == [
        (2, "Paragraph 2."),
        (3, "Paragraph 3."),
        (4, "Paragraph 4."),
    ]
    assert set(body["paragraphs"][0]) == {"id", "position", "text"}


async def test_a_book_can_be_read_while_its_search_is_still_being_prepared(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    book = await readable_book(db_session, await my_id(client, headers), BookStatus.INDEXING)

    response = await client.get(f"{BOOKS_URL}/{book.id}/chapters/0", headers=headers)

    assert response.status_code == 200


async def test_a_book_that_is_not_processed_yet_cannot_be_read(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    created = (await upload(client, headers, "fresh.txt", TXT)).json()
    owner = await my_id(client, headers)
    parsing = await readable_book(db_session, owner, BookStatus.PARSING)
    failed = await readable_book(db_session, owner, BookStatus.FAILED)

    responses = [
        await client.get(f"{BOOKS_URL}/{book_id}{suffix}", headers=headers)
        for book_id in (created["id"], parsing.id, failed.id)
        for suffix in ("/toc", "/chapters/0")
    ]
    saved = await client.put(
        f"{BOOKS_URL}/{created['id']}/progress", json={"paragraph_position": 0}, headers=headers
    )

    assert {r.status_code for r in responses} == {409}
    assert {r.json()["error"]["code"] for r in responses} == {"book_not_ready"}
    assert saved.status_code == 409


async def test_a_missing_chapter_is_not_found(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    book = await readable_book(db_session, await my_id(client, headers))

    response = await client.get(f"{BOOKS_URL}/{book.id}/chapters/9", headers=headers)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "chapter_not_found"


async def test_someone_elses_book_cannot_be_read_or_have_its_progress_saved(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    owner = await new_headers(client)
    stranger = await new_headers(client)
    book = await readable_book(db_session, await my_id(client, owner))

    responses = [
        await client.get(f"{BOOKS_URL}/{book.id}/toc", headers=stranger),
        await client.get(f"{BOOKS_URL}/{book.id}/chapters/0", headers=stranger),
        await client.put(
            f"{BOOKS_URL}/{book.id}/progress", json={"paragraph_position": 0}, headers=stranger
        ),
    ]

    assert [r.status_code for r in responses] == [404, 404, 404]
    assert {r.json()["error"]["code"] for r in responses} == {"book_not_found"}


async def test_a_demo_book_can_be_read_and_each_reader_keeps_their_own_progress(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    first = await new_headers(client)
    second = await new_headers(client)
    demo = await readable_book(db_session, None)

    saved = await client.put(
        f"{BOOKS_URL}/{demo.id}/progress", json={"paragraph_position": 4}, headers=first
    )

    assert (await client.get(f"{BOOKS_URL}/{demo.id}/toc", headers=second)).status_code == 200
    assert saved.json() == {"paragraph_position": 4, "progress_percent": 80}
    assert (await client.get(f"{BOOKS_URL}/{demo.id}", headers=first)).json()[
        "progress_percent"
    ] == 80
    assert (await client.get(f"{BOOKS_URL}/{demo.id}", headers=second)).json()[
        "progress_percent"
    ] == 0


async def test_progress_is_overwritten_not_duplicated(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    book = await readable_book(db_session, await my_id(client, headers))
    url = f"{BOOKS_URL}/{book.id}/progress"

    await client.put(url, json={"paragraph_position": 3}, headers=headers)
    await client.put(url, json={"paragraph_position": 1}, headers=headers)

    rows = list(await db_session.scalars(select(ReadingProgress)))
    assert [row.paragraph_position for row in rows] == [1]


async def test_progress_outside_the_book_is_rejected(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = await new_headers(client)
    book = await readable_book(db_session, await my_id(client, headers))
    url = f"{BOOKS_URL}/{book.id}/progress"

    last = await client.put(url, json={"paragraph_position": 4}, headers=headers)
    beyond = await client.put(url, json={"paragraph_position": 5}, headers=headers)
    negative = await client.put(url, json={"paragraph_position": -1}, headers=headers)
    extra = await client.put(url, json={"paragraph_position": 1, "x": 1}, headers=headers)

    assert last.status_code == 200
    assert (beyond.status_code, negative.status_code, extra.status_code) == (422, 422, 422)
    assert beyond.json()["error"]["code"] == "invalid_progress_position"
    assert (await db_session.scalars(select(ReadingProgress))).one().paragraph_position == 4


async def test_the_reader_endpoints_require_authentication(client: AsyncClient) -> None:
    book = "00000000-0000-0000-0000-000000000001"

    assert (await client.get(f"{BOOKS_URL}/{book}/toc")).status_code == 401
    assert (await client.get(f"{BOOKS_URL}/{book}/chapters/0")).status_code == 401
    assert (await client.put(f"{BOOKS_URL}/{book}/progress", json={})).status_code == 401


async def test_book_reports_when_it_was_last_read_only_to_its_reader(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    first = await new_headers(client)
    second = await new_headers(client)
    demo = await readable_book(db_session, None)
    unread = await client.get(f"{BOOKS_URL}/{demo.id}", headers=first)

    await client.put(
        f"{BOOKS_URL}/{demo.id}/progress", json={"paragraph_position": 1}, headers=first
    )

    assert unread.json()["last_read_at"] is None
    assert (await client.get(f"{BOOKS_URL}/{demo.id}", headers=first)).json()[
        "last_read_at"
    ] is not None
    assert (await client.get(f"{BOOKS_URL}/{demo.id}", headers=second)).json()[
        "last_read_at"
    ] is None
    listed = (await client.get(BOOKS_URL, headers=first)).json()
    assert [book["last_read_at"] is not None for book in listed if book["id"] == str(demo.id)] == [
        True
    ]
