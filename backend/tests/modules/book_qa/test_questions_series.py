from collections.abc import Callable
from uuid import UUID

import pytest
from app.integrations.ai.provider import AnswerBookQuestionRequest
from app.integrations.ai.schemas.book_answer import BookAnswerOutput
from app.modules.books.enums import BookStatus
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import user_id_of
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.modules.book_qa.chunk_setup import new_book, read_up_to
from tests.modules.book_qa.question_setup import ask, chunk_ids, new_premium_headers
from tests.modules.book_series.series_setup import write_series

type InstallProviders = Callable[..., None]

FIRST_EARLY = "Harry found the letter from the school."
FIRST_LATE = "Harry left the school after the final duel."
SECOND_EARLY = "Harry met the elf in the second summer."
SECOND_LATE = "Harry won the tournament at the end."
OUTSIDER = "A detective solved the case in London."


class Shelf:
    def __init__(self) -> None:
        self.headers: dict[str, str] = {}
        self.user_id = UUID(int=0)
        self.first = UUID(int=0)
        self.second = UUID(int=0)
        self.outsider = UUID(int=0)


@pytest.fixture
async def shelf(client: AsyncClient, db_session: AsyncSession) -> Shelf:
    shelf = Shelf()
    shelf.headers = await new_premium_headers(client, db_session)
    shelf.user_id = await user_id_of(client, shelf.headers)
    owner = shelf.user_id
    shelf.first = await new_book(
        db_session, [(10, FIRST_EARLY), (90, FIRST_LATE)], owner=owner, title="Book One"
    )
    shelf.second = await new_book(
        db_session, [(10, SECOND_EARLY), (90, SECOND_LATE)], owner=owner, title="Book Two"
    )
    shelf.outsider = await new_book(db_session, [(10, OUTSIDER)], owner=owner, title="Other")
    await read_up_to(db_session, owner, shelf.second, 50)
    await read_up_to(db_session, owner, shelf.first, 20)
    await read_up_to(db_session, owner, shelf.outsider, 50)
    return shelf


class Recorder:
    def __init__(self) -> None:
        self.requests: list[AnswerBookQuestionRequest] = []

    def __call__(self, request: AnswerBookQuestionRequest) -> BookAnswerOutput:
        self.requests.append(request)
        return BookAnswerOutput(
            answer="Answer.", found_in_text=True, cited_chunk_ids=[request.passages[0].id]
        )

    def texts(self, session_ids: dict[str, int]) -> set[str]:
        sent = {passage.id for passage in self.requests[-1].passages}
        return {text for text, chunk_id in session_ids.items() if chunk_id in sent}


async def all_chunks(db_session: AsyncSession, shelf: Shelf) -> dict[str, int]:
    merged: dict[str, int] = {}
    for book_id in (shelf.first, shelf.second, shelf.outsider):
        merged.update(await chunk_ids(db_session, book_id))
    return merged


async def test_a_question_to_a_later_volume_searches_the_earlier_volume_completely(
    client: AsyncClient,
    db_session: AsyncSession,
    shelf: Shelf,
    install_providers: InstallProviders,
) -> None:
    await write_series(client, shelf.headers, "Saga", [shelf.first, shelf.second])
    recorder = Recorder()
    install_providers(ai=FakeAIProvider(book_answer=recorder))

    response = await ask(client, shelf.headers, shelf.second, "Who is Harry?")

    assert response.status_code == 201
    assert recorder.texts(await all_chunks(db_session, shelf)) == {
        FIRST_EARLY,
        FIRST_LATE,
        SECOND_EARLY,
    }


async def test_a_question_to_the_first_volume_never_sees_the_later_ones(
    client: AsyncClient,
    db_session: AsyncSession,
    shelf: Shelf,
    install_providers: InstallProviders,
) -> None:
    await write_series(client, shelf.headers, "Saga", [shelf.first, shelf.second])
    recorder = Recorder()
    install_providers(ai=FakeAIProvider(book_answer=recorder))

    await ask(client, shelf.headers, shelf.first, "Who is Harry?")

    assert recorder.texts(await all_chunks(db_session, shelf)) == {FIRST_EARLY}


async def test_a_book_outside_every_series_is_searched_on_its_own(
    client: AsyncClient,
    db_session: AsyncSession,
    shelf: Shelf,
    install_providers: InstallProviders,
) -> None:
    await write_series(client, shelf.headers, "Saga", [shelf.first, shelf.second])
    recorder = Recorder()
    install_providers(ai=FakeAIProvider(book_answer=recorder))

    await ask(client, shelf.headers, shelf.outsider, "Who solved it?")

    assert recorder.texts(await all_chunks(db_session, shelf)) == {OUTSIDER}


async def test_the_series_of_another_reader_does_not_widen_the_search(
    client: AsyncClient,
    db_session: AsyncSession,
    shelf: Shelf,
    install_providers: InstallProviders,
) -> None:
    demo_first = await new_book(db_session, [(10, FIRST_EARLY)], title="Demo One")
    demo_second = await new_book(db_session, [(10, SECOND_EARLY)], title="Demo Two")
    stranger = await new_premium_headers(client, db_session)
    await write_series(client, stranger, "Theirs", [demo_first, demo_second])
    await read_up_to(db_session, shelf.user_id, demo_second, 50)
    recorder = Recorder()
    install_providers(ai=FakeAIProvider(book_answer=recorder))

    await ask(client, shelf.headers, demo_second, "Who is Harry?")

    sent = {passage.chapter_title for passage in recorder.requests[-1].passages}
    assert sent == {"One"}
    assert len(recorder.requests[-1].passages) == 1


async def test_an_earlier_volume_that_is_not_ready_is_skipped(
    client: AsyncClient,
    db_session: AsyncSession,
    shelf: Shelf,
    install_providers: InstallProviders,
) -> None:
    unfinished = await new_book(
        db_session,
        [(10, "Unfinished volume text.")],
        owner=shelf.user_id,
        status=BookStatus.INDEXING,
        title="Unfinished",
    )
    await write_series(client, shelf.headers, "Saga", [unfinished, shelf.second])
    recorder = Recorder()
    install_providers(ai=FakeAIProvider(book_answer=recorder))

    response = await ask(client, shelf.headers, shelf.second, "Who is Harry?")

    assert response.status_code == 201
    assert {p.chapter_title for p in recorder.requests[-1].passages} == {"One"}
    assert len(recorder.requests[-1].passages) == 1


async def test_a_citation_from_an_earlier_volume_names_that_book(
    client: AsyncClient,
    db_session: AsyncSession,
    shelf: Shelf,
    install_providers: InstallProviders,
) -> None:
    await write_series(client, shelf.headers, "Saga", [shelf.first, shelf.second])
    ids = await chunk_ids(db_session, shelf.first)
    cite = BookAnswerOutput(
        answer="In the first book.", found_in_text=True, cited_chunk_ids=[ids[FIRST_EARLY]]
    )
    install_providers(ai=FakeAIProvider(book_answer=cite))

    body = (await ask(client, shelf.headers, shelf.second, "Where is the letter?")).json()

    [citation] = body["citations"]
    assert (citation["book_id"], citation["book_title"]) == (str(shelf.first), "Book One")
    assert citation["paragraph_position"] == 9


async def test_the_passages_of_earlier_volumes_are_labelled_with_their_book(
    client: AsyncClient,
    shelf: Shelf,
    install_providers: InstallProviders,
) -> None:
    await write_series(client, shelf.headers, "Saga", [shelf.first, shelf.second])
    recorder = Recorder()
    install_providers(ai=FakeAIProvider(book_answer=recorder))

    await ask(client, shelf.headers, shelf.second, "Who is Harry?")

    labels = sorted(passage.chapter_title for passage in recorder.requests[-1].passages)
    assert labels == ["Book One: One", "Book One: One", "One"]
