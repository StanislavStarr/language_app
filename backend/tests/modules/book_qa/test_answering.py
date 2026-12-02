from uuid import UUID

from app.integrations.ai.provider import AIUnavailableError
from app.integrations.ai.schemas.book_answer import BookAnswerOutput
from app.modules.book_qa.answering import (
    NOT_FOUND_ANSWERS,
    AnswerContext,
    answer_from_passages,
)
from app.modules.book_qa.search_types import ChunkHit
from app.modules.users.enums import AnswerLanguage
from tests.fakes.fake_ai_provider import FakeAIProvider

HITS = [
    ChunkHit(1, UUID(int=1), 5, 3, 3, "Alice saw a Rabbit."),
    ChunkHit(2, UUID(int=1), 5, 4, 4, "The Rabbit ran away."),
]


def context(
    hits: list[ChunkHit], language: AnswerLanguage = AnswerLanguage.EN_SIMPLE
) -> AnswerContext:
    return AnswerContext("Who ran?", language, "B1", hits, {5: "Down"}, [])


async def test_without_passages_the_model_is_not_called() -> None:
    ai = FakeAIProvider()

    answer = await answer_from_passages(ai, context([], AnswerLanguage.RU))

    assert ai.calls == []
    assert answer is not None
    assert (answer.text, answer.found_in_text) == (NOT_FOUND_ANSWERS[AnswerLanguage.RU], False)


async def test_citations_that_were_not_sent_are_dropped_and_titles_are_attached() -> None:
    output = BookAnswerOutput(answer=" The Rabbit. ", found_in_text=True, cited_chunk_ids=[2, 99])
    ai = FakeAIProvider(book_answer=output)

    answer = await answer_from_passages(ai, context(HITS))

    assert answer is not None
    assert answer.text == "The Rabbit."
    assert [(c["chunk_id"], c["chapter_title"]) for c in answer.citations] == [(2, "Down")]


async def test_a_model_that_keeps_failing_gives_no_answer() -> None:
    ai = FakeAIProvider(error=AIUnavailableError())

    assert await answer_from_passages(ai, context(HITS)) is None
