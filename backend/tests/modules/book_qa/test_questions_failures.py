from collections.abc import Callable
from uuid import uuid4

import pytest
from app.integrations.ai.prompts.answer_book_question import MAX_QUESTION_CHARS
from app.integrations.ai.provider import (
    AIError,
    AIInvalidOutputError,
    AIUnavailableError,
    AnswerBookQuestionRequest,
)
from app.integrations.ai.schemas.book_answer import BookAnswerOutput
from app.modules.book_qa.constants import QUESTION_MAX_LENGTH
from app.modules.books.enums import BookStatus
from app.modules.usage.models import DailyUsage
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import user_id_of
from tests.fakes.embeddings import FakeEmbeddingProvider
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.modules.book_qa.chunk_setup import new_book, read_up_to
from tests.modules.book_qa.conftest import Reader
from tests.modules.book_qa.question_setup import (
    EARLY,
    answering,
    ask,
    new_premium_headers,
    questions_url,
)
from tests.modules.books.book_samples import create_demo_book, new_headers

type InstallProviders = Callable[..., None]


@pytest.mark.usefixtures("one_question_a_day")
async def test_the_daily_limit_stops_the_next_question(
    client: AsyncClient, reader: Reader, install_providers: InstallProviders
) -> None:
    ai = FakeAIProvider(book_answer=answering(False))
    install_providers(ai=ai)

    first = await ask(client, reader.headers, reader.book_id)
    second = await ask(client, reader.headers, reader.book_id)

    assert first.status_code == 201
    assert second.status_code == 429
    assert second.json()["error"]["code"] == "usage_limit_exceeded"
    assert len(ai.calls) == 1


async def test_a_book_that_is_still_being_processed_cannot_be_asked(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers = await new_premium_headers(client, db_session)
    user_id = await user_id_of(client, headers)
    book_id = await new_book(db_session, [(10, EARLY)], owner=user_id, status=BookStatus.INDEXING)
    install_providers(ai=FakeAIProvider(book_answer=answering(False)))

    response = await ask(client, headers, book_id)

    assert (response.status_code, response.json()["error"]["code"]) == (409, "book_not_indexed")


async def test_a_ready_book_without_chunks_cannot_be_asked(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers = await new_premium_headers(client, db_session)
    book = await create_demo_book(db_session, "Empty")
    install_providers(ai=FakeAIProvider(book_answer=answering(False)))

    response = await ask(client, headers, book.id)

    assert (response.status_code, response.json()["error"]["code"]) == (409, "book_not_indexed")


async def test_a_demo_book_can_be_asked_by_anyone(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers = await new_premium_headers(client, db_session)
    book_id = await new_book(db_session, [(10, EARLY)])
    user_id = await user_id_of(client, headers)
    await read_up_to(db_session, user_id, book_id, 50)
    install_providers(ai=FakeAIProvider(book_answer=answering(False)))

    response = await ask(client, headers, book_id)

    assert response.status_code == 201


async def test_someone_elses_book_does_not_exist_for_the_asker(
    client: AsyncClient, reader: Reader, install_providers: InstallProviders
) -> None:
    install_providers(ai=FakeAIProvider(book_answer=answering(False)))
    stranger = await new_headers(client)

    asked = await ask(client, stranger, reader.book_id)
    unknown = await ask(client, stranger, uuid4())

    assert (asked.status_code, unknown.status_code) == (404, 404)


@pytest.mark.parametrize("question", ["", "   ", "x" * 301])
async def test_the_question_must_be_between_one_and_three_hundred_characters(
    client: AsyncClient, reader: Reader, question: str
) -> None:
    response = await ask(client, reader.headers, reader.book_id, question)

    assert response.status_code == 422


async def test_an_unknown_answer_language_is_refused(client: AsyncClient, reader: Reader) -> None:
    response = await ask(client, reader.headers, reader.book_id, language="fr")

    assert response.status_code == 422


async def test_an_invalid_model_answer_is_retried_once(
    client: AsyncClient, reader: Reader, install_providers: InstallProviders
) -> None:
    outcomes: list[BookAnswerOutput | AIInvalidOutputError] = [
        AIInvalidOutputError(),
        answering(False),
    ]
    calls = 0

    def flaky(_request: AnswerBookQuestionRequest) -> BookAnswerOutput:
        nonlocal calls
        outcome = outcomes[calls]
        calls += 1
        if isinstance(outcome, AIInvalidOutputError):
            raise outcome
        return outcome

    install_providers(ai=FakeAIProvider(book_answer=flaky))

    response = await ask(client, reader.headers, reader.book_id)

    assert (response.status_code, calls) == (201, 2)


@pytest.mark.parametrize("error", [AIUnavailableError(), AIInvalidOutputError()])
async def test_a_model_that_keeps_failing_gives_a_temporary_error_and_stores_nothing(
    client: AsyncClient,
    reader: Reader,
    install_providers: InstallProviders,
    error: AIError,
) -> None:
    install_providers(ai=FakeAIProvider(error=error))

    response = await ask(client, reader.headers, reader.book_id)
    history = await client.get(questions_url(reader.book_id), headers=reader.headers)

    assert (response.status_code, response.json()["error"]["code"]) == (
        503,
        "ai_temporarily_unavailable",
    )
    assert history.json() == []


async def test_without_ai_the_service_is_temporarily_unavailable(
    client: AsyncClient, reader: Reader, install_providers: InstallProviders
) -> None:
    install_providers(ai=None)

    response = await ask(client, reader.headers, reader.book_id)

    assert response.status_code == 503


async def test_without_embeddings_the_service_is_temporarily_unavailable(
    app: FastAPI, client: AsyncClient, reader: Reader, install_providers: InstallProviders
) -> None:
    install_providers(ai=FakeAIProvider(book_answer=answering(False)))
    app.state.embeddings = None

    response = await ask(client, reader.headers, reader.book_id)

    assert response.status_code == 503


async def test_the_question_is_embedded_for_the_search(
    client: AsyncClient,
    reader: Reader,
    install_providers: InstallProviders,
    embeddings: FakeEmbeddingProvider,
) -> None:
    install_providers(ai=FakeAIProvider(book_answer=answering(False)))

    await ask(client, reader.headers, reader.book_id, "Who did Alice follow?")

    assert embeddings.calls == [["Who did Alice follow?"]]


def test_the_prompt_question_limit_matches_the_api_limit() -> None:
    assert MAX_QUESTION_CHARS == QUESTION_MAX_LENGTH


async def test_a_free_reader_gets_the_subscription_error_and_spends_nothing(
    client: AsyncClient, db_session: AsyncSession, install_providers: InstallProviders
) -> None:
    headers = await new_headers(client)
    user_id = await user_id_of(client, headers)
    book_id = await new_book(db_session, [(10, EARLY)], owner=user_id)
    await read_up_to(db_session, user_id, book_id, 50)
    ai = FakeAIProvider(book_answer=answering(False))
    install_providers(ai=ai)

    response = await ask(client, headers, book_id)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "plan_required"
    assert response.json()["error"]["details"] == {"kind": "book_question"}
    assert ai.calls == []
    assert (await db_session.scalars(select(DailyUsage))).all() == []
