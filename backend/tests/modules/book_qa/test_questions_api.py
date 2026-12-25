from collections.abc import Callable

from app.integrations.ai.provider import (
    AnswerBookQuestionRequest,
)
from app.integrations.ai.schemas.book_answer import BookAnswerOutput
from app.integrations.ai.tiers import AIProviders
from app.modules.book_qa.models import BookQuestion
from app.modules.users.enums import AnswerLanguage
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import user_id_of
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.modules.book_qa.chunk_setup import new_book, read_up_to
from tests.modules.book_qa.conftest import Reader
from tests.modules.book_qa.question_setup import (
    EARLY,
    LATE,
    MIDDLE,
    answering,
    ask,
    chunk_ids,
    new_premium_headers,
    questions_url,
)
from tests.modules.books.book_samples import new_headers

type InstallProviders = Callable[..., None]


async def test_the_answer_comes_with_the_passages_it_is_based_on(
    client: AsyncClient,
    db_session: AsyncSession,
    reader: Reader,
    install_providers: InstallProviders,
) -> None:
    ids = await chunk_ids(db_session, reader.book_id)
    install_providers(ai=FakeAIProvider(book_answer=answering(True, [ids[EARLY]])))

    response = await ask(client, reader.headers, reader.book_id)

    body = response.json()
    assert response.status_code == 201
    assert body["answer"] == "She followed the Rabbit."
    assert body["found_in_text"] is True
    assert body["answer_language"] == "en_simple"
    assert body["citations"] == [
        {
            "chunk_id": ids[EARLY],
            "chapter_title": "Down",
            "paragraph_position": 9,
            "snippet": EARLY,
            "book_id": str(reader.book_id),
            "book_title": "b",
        }
    ]


async def test_citations_outside_the_given_passages_are_dropped(
    client: AsyncClient,
    db_session: AsyncSession,
    reader: Reader,
    install_providers: InstallProviders,
) -> None:
    ids = await chunk_ids(db_session, reader.book_id)
    invented = [ids[LATE], 999_999, ids[EARLY], ids[EARLY]]
    install_providers(ai=FakeAIProvider(book_answer=answering(True, invented)))

    body = (await ask(client, reader.headers, reader.book_id)).json()

    assert [citation["chunk_id"] for citation in body["citations"]] == [ids[EARLY]]
    assert body["found_in_text"] is True


async def test_an_answer_that_cites_nothing_real_is_not_found_in_the_text(
    client: AsyncClient, reader: Reader, install_providers: InstallProviders
) -> None:
    install_providers(ai=FakeAIProvider(book_answer=answering(True, [999_999])))

    body = (await ask(client, reader.headers, reader.book_id)).json()

    assert (body["found_in_text"], body["citations"]) == (False, [])


async def test_an_answer_marked_as_not_found_carries_no_citations(
    client: AsyncClient,
    db_session: AsyncSession,
    reader: Reader,
    install_providers: InstallProviders,
) -> None:
    ids = await chunk_ids(db_session, reader.book_id)
    install_providers(ai=FakeAIProvider(book_answer=answering(False, [ids[EARLY]])))

    body = (await ask(client, reader.headers, reader.book_id)).json()

    assert (body["found_in_text"], body["citations"]) == (False, [])


async def test_only_the_part_of_the_book_before_the_reading_position_is_sent(
    client: AsyncClient,
    db_session: AsyncSession,
    reader: Reader,
    install_providers: InstallProviders,
) -> None:
    seen: list[AnswerBookQuestionRequest] = []

    def record(request: AnswerBookQuestionRequest) -> BookAnswerOutput:
        seen.append(request)
        return answering(False)

    install_providers(ai=FakeAIProvider(book_answer=record))

    await ask(client, reader.headers, reader.book_id, "How did the story end? " + LATE)

    ids = await chunk_ids(db_session, reader.book_id)
    sent = {passage.id for passage in seen[0].passages}
    assert sent == {ids[EARLY], ids[MIDDLE]}
    assert ids[LATE] not in sent


async def test_the_reading_position_comes_from_the_server_not_from_the_request(
    client: AsyncClient,
    db_session: AsyncSession,
    reader: Reader,
    install_providers: InstallProviders,
) -> None:
    seen: list[AnswerBookQuestionRequest] = []

    def record(request: AnswerBookQuestionRequest) -> BookAnswerOutput:
        seen.append(request)
        return answering(False)

    install_providers(ai=FakeAIProvider(book_answer=record))

    response = await client.post(
        questions_url(reader.book_id),
        json={"question": "q", "answer_language": "ru", "reading_position": 999},
        headers=reader.headers,
    )

    ids = await chunk_ids(db_session, reader.book_id)
    assert response.status_code == 201
    assert ids[LATE] not in {passage.id for passage in seen[0].passages}


async def test_nothing_read_yet_gives_a_fixed_answer_without_calling_the_model(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers = await new_premium_headers(client, db_session)
    user_id = await user_id_of(client, headers)
    book_id = await new_book(db_session, [(10, EARLY)], owner=user_id)
    await read_up_to(db_session, user_id, book_id, 5)
    ai = FakeAIProvider()
    install_providers(ai=ai)

    english = (await ask(client, headers, book_id)).json()
    russian = (await ask(client, headers, book_id, language="ru")).json()

    assert ai.calls == []
    assert (english["found_in_text"], english["citations"]) == (False, [])
    assert english["answer"].startswith("I could not find")
    assert russian["answer"] == "В прочитанной части книги ответа нет."  # noqa: RUF001


async def test_the_model_gets_the_level_the_language_and_the_last_three_exchanges(
    client: AsyncClient, reader: Reader, install_providers: InstallProviders
) -> None:
    seen: list[AnswerBookQuestionRequest] = []

    def record(request: AnswerBookQuestionRequest) -> BookAnswerOutput:
        seen.append(request)
        return answering(False)

    install_providers(ai=FakeAIProvider(book_answer=record))
    for number in range(5):
        await ask(client, reader.headers, reader.book_id, f"Question {number}?")

    await ask(client, reader.headers, reader.book_id, "Latest?", language="ru")

    assert [past.question for past in seen[-1].history] == [
        "Question 2?",
        "Question 3?",
        "Question 4?",
    ]
    assert seen[-1].answer_style == "ru"
    assert seen[-1].cefr_level in {"A1", "A2", "B1", "B2", "C1", "C2"}
    assert seen[0].history == ()


async def test_history_is_listed_newest_first_and_only_for_its_owner(
    client: AsyncClient, reader: Reader, install_providers: InstallProviders
) -> None:
    install_providers(ai=FakeAIProvider(book_answer=answering(False)))
    for number in range(3):
        await ask(client, reader.headers, reader.book_id, f"Question {number}?")
    stranger = await new_headers(client)

    mine = await client.get(questions_url(reader.book_id), headers=reader.headers)
    limited = await client.get(
        questions_url(reader.book_id), params={"limit": 2}, headers=reader.headers
    )
    theirs = await client.get(questions_url(reader.book_id), headers=stranger)

    assert [item["question"] for item in mine.json()] == [
        "Question 2?",
        "Question 1?",
        "Question 0?",
    ]
    assert len(limited.json()) == 2
    assert theirs.status_code == 404


async def test_a_question_stored_before_series_existed_has_citations_without_a_book(
    client: AsyncClient, db_session: AsyncSession, reader: Reader
) -> None:
    db_session.add(
        BookQuestion(
            user_id=reader.user_id,
            book_id=reader.book_id,
            question="Old question?",
            answer="Old answer.",
            answer_language=AnswerLanguage.EN_SIMPLE,
            reading_position=5,
            citations=[
                {"chunk_id": 1, "chapter_title": "Down", "paragraph_position": 2, "snippet": "x"}
            ],
            found_in_text=True,
            model="m",
            prompt_version="answer_book_question-v1",
            input_tokens=1,
            output_tokens=1,
        )
    )
    await db_session.flush()

    [item] = (await client.get(questions_url(reader.book_id), headers=reader.headers)).json()

    assert item["citations"][0]["book_id"] is None
    assert item["citations"][0]["book_title"] is None


async def test_a_subscriber_is_answered_by_the_advanced_model(
    client: AsyncClient, reader: Reader, install_providers: InstallProviders
) -> None:
    basic = FakeAIProvider(book_answer=answering(False))
    advanced = FakeAIProvider(book_answer=answering(False))
    install_providers(ai=AIProviders(basic, advanced))

    response = await ask(client, reader.headers, reader.book_id)

    assert response.status_code == 201
    assert (len(basic.calls), len(advanced.calls)) == (0, 1)
