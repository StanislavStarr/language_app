from uuid import UUID

from app.integrations.ai.provider import AIUnavailableError, AnswerBookQuestionRequest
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
    return AnswerContext(
        "Who ran?", language, "B1", hits, {5: "Down"}, [], UUID(int=1), {UUID(int=1): "Alice"}
    )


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


async def test_passages_of_other_volumes_are_labelled_with_the_volume_and_cited_with_it() -> None:
    seen: list[AnswerBookQuestionRequest] = []

    def record(request: AnswerBookQuestionRequest) -> BookAnswerOutput:
        seen.append(request)
        return BookAnswerOutput(answer="Yes.", found_in_text=True, cited_chunk_ids=[1, 2])

    earlier = UUID(int=7)
    hits = [
        ChunkHit(1, earlier, 5, 3, 3, "Alice saw a Rabbit."),
        ChunkHit(2, UUID(int=1), 5, 4, 4, "The Rabbit ran away."),
    ]
    context = AnswerContext(
        "Who ran?",
        AnswerLanguage.EN_SIMPLE,
        "B1",
        hits,
        {5: "Down"},
        [],
        UUID(int=1),
        {UUID(int=1): "Second", earlier: "First"},
    )

    answer = await answer_from_passages(FakeAIProvider(book_answer=record), context)

    assert [passage.chapter_title for passage in seen[0].passages] == ["First: Down", "Down"]
    assert answer is not None
    assert [(c["book_id"], c["book_title"]) for c in answer.citations] == [
        (str(earlier), "First"),
        (str(UUID(int=1)), "Second"),
    ]
