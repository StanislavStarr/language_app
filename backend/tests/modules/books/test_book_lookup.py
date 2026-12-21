from uuid import UUID

from app.integrations.ai.provider import SelectSenseRequest
from app.integrations.ai.schemas.sense_selection import SenseSelectionOutput
from app.modules.books.enums import BookFormat, BookStatus
from app.modules.books.models import Book, BookChapter, BookParagraph
from app.modules.lexicon.models import Meaning
from app.modules.vocabulary.models import UserVocabularyItem
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import (
    bearer,
    create_lexeme,
    create_meaning,
    create_phrasal_verb,
    sign_in_new_device,
)
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.modules.lexicon.conftest import InstallProviders

PARAGRAPH = (
    "She went home. The old man looked forward to the summer, and he smiled. Nobody noticed."
)
SPANS = [0, 14, 15, 71, 72, 87]
LOOKUP_URL = "/api/v1/lexemes/lookup"
VOCABULARY_URL = "/api/v1/vocabulary"


class BookFixture:
    def __init__(self, book: Book, paragraph: BookParagraph) -> None:
        self.book_id = book.id
        self.paragraph_id = paragraph.id

    def span(self, fragment: str, **overrides: object) -> dict[str, object]:
        start = PARAGRAPH.index(fragment)
        body: dict[str, object] = {
            "source": "book",
            "book_id": str(self.book_id),
            "paragraph_id": self.paragraph_id,
            "char_start": start,
            "char_end": start + len(fragment),
        }
        return {**body, **overrides}


async def make_book(
    session: AsyncSession, owner: str | None, status: BookStatus = BookStatus.READY, sha: str = "a"
) -> BookFixture:
    book = Book(
        owner_user_id=owner,
        title="Story",
        format=BookFormat.TXT,
        status=status,
        file_sha256=sha * 64,
        chapter_count=1,
        paragraph_count=1,
    )
    session.add(book)
    await session.flush()
    chapter = BookChapter(book_id=book.id, chapter_index=0, title="One")
    session.add(chapter)
    await session.flush()
    paragraph = BookParagraph(
        book_id=book.id, chapter_id=chapter.id, position=0, text=PARAGRAPH, sentence_spans=SPANS
    )
    session.add(paragraph)
    await session.flush()
    return BookFixture(book, paragraph)


async def user_with_book(
    client: AsyncClient, session: AsyncSession
) -> tuple[dict[str, str], BookFixture]:
    headers = bearer(await sign_in_new_device(client))
    me = (await client.get("/api/v1/users/me", headers=headers)).json()
    return headers, await make_book(session, me["id"])


async def summer_meaning(session: AsyncSession) -> int:
    lexeme = await create_lexeme(session, "summer")
    return (
        await create_meaning(
            session, lexeme, "The warmest season.", 1, translations={"ru": ["лето"]}
        )
    ).id


async def test_a_word_from_a_book_is_looked_up_in_the_context_of_its_sentence(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers, book = await user_with_book(client, db_session)
    lexeme = await create_lexeme(db_session, "summer")
    await create_meaning(
        db_session, lexeme, "The warmest season.", 1, translations={"ru": ["лето"]}
    )
    second = await create_meaning(
        db_session, lexeme, "A bright period.", 2, translations={"ru": ["пора"]}
    )

    def choose_second(request: SelectSenseRequest) -> SenseSelectionOutput:
        assert request.sentence == "The old man looked forward to the summer, and he smiled."
        assert request.word == "summer"
        return SenseSelectionOutput(
            selected_meaning_id=second.id, contextual_translation="лето", confidence=0.9
        )

    ai = FakeAIProvider(sense=choose_second)
    install_providers(ai=ai)

    response = await client.post(LOOKUP_URL, json=book.span("summer"), headers=headers)

    body = response.json()
    assert response.status_code == 200
    assert body["lexeme"]["lemma"] == "summer"
    assert body["recommended"]["meaning_id"] == second.id
    assert body["context_sentence"] == "The old man looked forward to the summer, and he smiled."
    assert [name for name, _ in ai.calls] == ["select_sense"]


async def test_a_phrase_inside_a_sentence_is_looked_up_by_its_text(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    lexeme = await create_lexeme(db_session, "looked forward")
    await create_meaning(db_session, lexeme, "Anticipated.", 1, translations={"ru": ["ждал"]})

    response = await client.post(LOOKUP_URL, json=book.span("looked forward"), headers=headers)

    assert response.status_code == 200
    assert response.json()["lexeme"]["lemma"] == "looked forward"


async def test_a_listed_phrasal_verb_of_three_words_is_looked_up_in_its_inflected_form(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    await create_phrasal_verb(db_session, "look forward to", forms=["looked forward to"])

    response = await client.post(LOOKUP_URL, json=book.span("looked forward to"), headers=headers)

    assert response.status_code == 200
    assert response.json()["lexeme"]["lemma"] == "look forward to"


async def test_three_words_that_are_not_a_listed_phrasal_verb_are_refused(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    await create_phrasal_verb(db_session, "look forward to", forms=["looked forward to"])
    meaning_id = await summer_meaning(db_session)

    lookup = await client.post(LOOKUP_URL, json=book.span("The old man"), headers=headers)
    saved = await client.post(
        VOCABULARY_URL,
        json={**book.span("The old man"), "meaning_id": meaning_id},
        headers=headers,
    )

    assert (lookup.status_code, saved.status_code) == (422, 422)
    assert lookup.json()["error"]["code"] == "phrase_not_allowed"
    assert saved.json()["error"]["code"] == "phrase_not_allowed"
    assert (await client.get(VOCABULARY_URL, headers=headers)).json()["items"] == []


async def test_a_listed_phrasal_verb_of_three_words_is_saved_from_a_book(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    lexeme = await create_phrasal_verb(db_session, "look forward to", forms=["looked forward to"])
    meaning_id = await db_session.scalar(select(Meaning.id).where(Meaning.lexeme_id == lexeme.id))

    saved = await client.post(
        VOCABULARY_URL,
        json={**book.span("looked forward to"), "meaning_id": meaning_id},
        headers=headers,
    )

    assert saved.status_code == 201


async def test_more_than_three_words_cannot_be_looked_up_or_saved(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    meaning_id = await summer_meaning(db_session)

    lookup = await client.post(LOOKUP_URL, json=book.span("looked forward to the"), headers=headers)
    saved = await client.post(
        VOCABULARY_URL,
        json={**book.span("looked forward to the"), "meaning_id": meaning_id},
        headers=headers,
    )

    assert (lookup.status_code, saved.status_code) == (422, 422)
    assert lookup.json()["error"]["code"] == "invalid_span"
    assert (await client.get(VOCABULARY_URL, headers=headers)).json()["items"] == []


async def test_a_phrase_across_a_sentence_boundary_is_rejected(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)

    response = await client.post(LOOKUP_URL, json=book.span("home. The"), headers=headers)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "phrase_crosses_sentence"


async def test_a_span_outside_the_paragraph_is_rejected(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)

    beyond = await client.post(
        LOOKUP_URL, json=book.span("summer", char_end=len(PARAGRAPH) + 5), headers=headers
    )
    reversed_span = await client.post(
        LOOKUP_URL, json=book.span("summer", char_start=50, char_end=40), headers=headers
    )

    assert (beyond.status_code, reversed_span.status_code) == (422, 422)
    assert beyond.json()["error"]["code"] == "invalid_span"


async def test_a_negative_offset_or_unknown_field_is_a_validation_error(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)

    negative = await client.post(
        LOOKUP_URL, json=book.span("summer", char_start=-1), headers=headers
    )
    extra = await client.post(LOOKUP_URL, json=book.span("summer", text="x"), headers=headers)

    assert (negative.status_code, extra.status_code) == (422, 422)


async def test_someone_elses_book_and_foreign_paragraphs_are_not_found(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    owner_headers, book = await user_with_book(client, db_session)
    stranger = bearer(await sign_in_new_device(client))
    me = (await client.get("/api/v1/users/me", headers=owner_headers)).json()
    other_book = await make_book(db_session, me["id"], sha="b")

    foreign_book = await client.post(LOOKUP_URL, json=book.span("summer"), headers=stranger)
    wrong_paragraph = await client.post(
        LOOKUP_URL,
        json=book.span("summer", paragraph_id=other_book.paragraph_id),
        headers=owner_headers,
    )

    assert foreign_book.status_code == 404
    assert foreign_book.json()["error"]["code"] == "book_not_found"
    assert wrong_paragraph.status_code == 404
    assert wrong_paragraph.json()["error"]["code"] == "paragraph_not_found"


async def test_a_book_that_is_not_ready_cannot_be_used_for_lookup(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers = bearer(await sign_in_new_device(client))
    me = (await client.get("/api/v1/users/me", headers=headers)).json()
    book = await make_book(db_session, me["id"], BookStatus.PARSING)

    response = await client.post(LOOKUP_URL, json=book.span("summer"), headers=headers)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "book_not_ready"


async def test_a_demo_book_can_be_used_by_anyone(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    demo = await make_book(db_session, None, sha="c")
    lexeme = await create_lexeme(db_session, "summer")
    await create_meaning(
        db_session, lexeme, "The warmest season.", 1, translations={"ru": ["лето"]}
    )
    headers = bearer(await sign_in_new_device(client))

    response = await client.post(LOOKUP_URL, json=demo.span("summer"), headers=headers)

    assert response.status_code == 200


async def test_saving_a_word_from_a_book_keeps_its_place_and_sentence(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    meaning_id = await summer_meaning(db_session)
    body = {**book.span("summer"), "meaning_id": meaning_id, "context_translation": "лето"}

    created = await client.post(VOCABULARY_URL, json=body, headers=headers)

    item = created.json()
    assert created.status_code == 201
    assert item["source_type"] == "book"
    assert item["book_id"] == str(book.book_id)
    assert item["paragraph_id"] == book.paragraph_id
    assert item["source_context"] == "The old man looked forward to the summer, and he smiled."
    assert item["context_translation"] == "лето"
    stored = await db_session.get_one(UserVocabularyItem, UUID(item["id"]))
    assert (stored.book_id, stored.paragraph_id) == (book.book_id, book.paragraph_id)


async def test_the_client_cannot_choose_the_context_of_a_book_word(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    meaning_id = await summer_meaning(db_session)
    body = {**book.span("summer"), "meaning_id": meaning_id, "context_sentence": "Fake context."}

    response = await client.post(VOCABULARY_URL, json=body, headers=headers)

    assert response.status_code == 422


async def test_saving_from_a_book_rejects_bad_spans_and_foreign_books(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    stranger = bearer(await sign_in_new_device(client))
    meaning_id = await summer_meaning(db_session)
    base = {"meaning_id": meaning_id}

    crossing = await client.post(
        VOCABULARY_URL, json={**book.span("home. The"), **base}, headers=headers
    )
    foreign = await client.post(
        VOCABULARY_URL, json={**book.span("summer"), **base}, headers=stranger
    )

    assert crossing.status_code == 422
    assert crossing.json()["error"]["code"] == "phrase_crosses_sentence"
    assert foreign.status_code == 404
    assert (await client.get(VOCABULARY_URL, headers=headers)).json()["items"] == []


async def test_deleting_the_book_keeps_the_word_but_forgets_the_place(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    meaning_id = await summer_meaning(db_session)
    created = await client.post(
        VOCABULARY_URL, json={**book.span("summer"), "meaning_id": meaning_id}, headers=headers
    )

    await client.delete(f"/api/v1/books/{book.book_id}", headers=headers)

    item = (await client.get(f"{VOCABULARY_URL}/{created.json()['id']}", headers=headers)).json()
    assert (item["book_id"], item["paragraph_id"]) == (None, None)
    assert item["source_context"] == "The old man looked forward to the summer, and he smiled."


async def test_a_word_saved_manually_cannot_be_saved_again_from_a_book_and_keeps_its_first_source(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, book = await user_with_book(client, db_session)
    meaning_id = await summer_meaning(db_session)
    first = await client.post(
        VOCABULARY_URL, json={"source": "manual", "meaning_id": meaning_id}, headers=headers
    )

    again = await client.post(
        VOCABULARY_URL, json={**book.span("summer"), "meaning_id": meaning_id}, headers=headers
    )

    assert again.status_code == 409
    assert again.json()["error"]["code"] == "already_in_vocabulary"
    assert again.json()["error"]["details"]["vocabulary_item_id"] == first.json()["id"]
    item = (await client.get(f"{VOCABULARY_URL}/{first.json()['id']}", headers=headers)).json()
    assert (item["source_type"], item["book_id"]) == ("manual", None)
