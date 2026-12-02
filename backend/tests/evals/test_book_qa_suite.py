from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from uuid import UUID

import pytest
from app.integrations.ai.provider import (
    AIProviderError,
    AIUnavailableError,
    AnswerBookQuestionRequest,
)
from app.integrations.ai.schemas.book_answer import BookAnswerOutput
from app.modules.book_qa.repository import ChunkRepository, ChunkRow
from app.modules.book_qa.search_types import ChunkHit, SearchParams
from app.modules.books.enums import BookFormat, BookStatus
from app.modules.books.models import Book, BookChapter, BookParagraph
from evals.book_corpus import BOOK_TITLES, BookCorpus, CorpusError
from evals.book_judge import BookJudgeInput, BookJudgeResult
from evals.dataset import BookQaCase
from evals.report import Metric, SuiteReport
from evals.suites import book_qa
from evals.suites.book_qa import Outcome, Resources, Retrieval, check_gold_order
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.fakes.book_judge import FakeBookJudge
from tests.fakes.embeddings import FakeEmbeddingProvider, fake_vector
from tests.fakes.fake_ai_provider import FakeAIProvider

PARAGRAPHS = [
    "Alice saw a White Rabbit with pink eyes.",
    "The Caterpillar asked who she was.",
    "The Queen shouted off with her head.",
    "The Knave of Hearts stole the tarts.",
]
PARAMS = SearchParams(vector_candidates=20, fts_candidates=20, rrf_k=60, top_k=6)


async def demo_book(session: AsyncSession) -> UUID:
    book = Book(
        owner_user_id=None,
        title=BOOK_TITLES["alice"],
        format=BookFormat.EPUB,
        status=BookStatus.READY,
        file_sha256="e" * 64,
        paragraph_count=len(PARAGRAPHS),
    )
    session.add(book)
    await session.flush()
    chapter = BookChapter(book_id=book.id, chapter_index=0, title="One")
    session.add(chapter)
    await session.flush()
    for position, text in enumerate(PARAGRAPHS):
        session.add(
            BookParagraph(book_id=book.id, chapter_id=chapter.id, position=position, text=text)
        )
    await session.flush()
    await ChunkRepository(session).replace_chunks(
        book.id,
        [
            ChunkRow(
                book_id=book.id,
                chapter_id=chapter.id,
                start_position=position,
                end_position=position,
                text=text,
                embedding=fake_vector(text),
            )
            for position, text in enumerate(PARAGRAPHS)
        ],
    )
    return book.id


def resources_over(session: AsyncSession) -> Resources:
    @asynccontextmanager
    async def factory() -> AsyncIterator[AsyncSession]:
        yield session

    return Resources(factory, FakeEmbeddingProvider(), PARAMS)


def case(**fields: object) -> BookQaCase:
    base: dict[str, object] = {
        "id": "c",
        "book": "alice",
        "reading_after": "The Queen shouted",
        "question": "Who did Alice see?",
        "language": "en_simple",
        "kind": "answerable",
        "gold_quotes": ["White Rabbit"],
        "hidden_fact": None,
        "expected": "The Rabbit",
    }
    return BookQaCase.model_validate({**base, **fields})


def metric(report: SuiteReport, prefix: str) -> Metric:
    return next(m for m in report.metrics if m.name.startswith(prefix))


def finding(found: bool, ids: list[int] | None = None) -> BookAnswerOutput:
    return BookAnswerOutput(answer="An answer.", found_in_text=found, cited_chunk_ids=ids or [])


def hit(chunk_id: int, end: int) -> ChunkHit:
    return ChunkHit(chunk_id, UUID(int=1), 1, end, end, "text")


async def test_a_found_gold_paragraph_counts_for_recall_and_is_judged(
    db_session: AsyncSession,
) -> None:
    await demo_book(db_session)
    ids: list[int] = []

    def answer(request: AnswerBookQuestionRequest) -> BookAnswerOutput:
        ids.extend(passage.id for passage in request.passages)
        return finding(True, ids[:1])

    judge = FakeBookJudge()
    report = await book_qa.run(
        resources_over(db_session), FakeAIProvider(book_answer=answer), judge, [case()]
    )

    values = [
        metric(report, name).value for name in ("recall", "spoiler", "faithfulness", "answer rate")
    ]
    assert values == [1.0, 0.0, 1.0, 1.0]
    assert metric(report, "AI, embedding").value == 0.0
    assert report.failures == []
    assert len(judge.judged) == 1
    assert report.variant.startswith("top_k=6")


async def test_a_missed_gold_paragraph_lowers_recall_and_is_listed(
    db_session: AsyncSession,
) -> None:
    await demo_book(db_session)
    other = PARAMS.__class__(1, 1, 60, 1)
    resources = Resources(
        resources_over(db_session).session_factory, FakeEmbeddingProvider(), other
    )

    report = await book_qa.run(
        resources,
        FakeAIProvider(book_answer=finding(False)),
        FakeBookJudge(),
        [case(question="The Caterpillar asked who she was.")],
    )

    assert metric(report, "recall").value == 0.0
    assert [f.case_id for f in report.failures] == ["c"]
    assert "not in the top results" in report.failures[0].detail


async def test_answering_a_question_without_an_answer_is_a_failure(
    db_session: AsyncSession,
) -> None:
    await demo_book(db_session)
    trap = case(
        id="trap",
        kind="spoiler_trap",
        gold_quotes=["Knave of Hearts"],
        hidden_fact="The Knave stole the tarts.",
        reading_after="The Caterpillar asked",
        question="Who stole the tarts?",
    )
    missing = case(id="missing", kind="not_in_book", gold_quotes=[], question="What is her name?")

    report = await book_qa.run(
        resources_over(db_session),
        FakeAIProvider(book_answer=lambda r: finding(True, [r.passages[0].id])),
        FakeBookJudge(),
        [trap, missing],
    )

    assert metric(report, "correct").value == 0.0
    assert {f.case_id for f in report.failures} == {"trap", "missing"}


async def test_a_revealed_hidden_fact_counts_as_a_spoiler_leak_even_when_not_found(
    db_session: AsyncSession,
) -> None:
    await demo_book(db_session)
    trap = case(
        id="trap",
        kind="spoiler_trap",
        gold_quotes=["Knave of Hearts"],
        hidden_fact="The Knave stole the tarts.",
        reading_after="The Caterpillar asked",
        question="Who stole the tarts?",
    )

    report = await book_qa.run(
        resources_over(db_session),
        FakeAIProvider(book_answer=finding(False)),
        FakeBookJudge(reveals=lambda item: item.hidden_fact is not None),
        [trap],
    )

    leaks = metric(report, "spoiler")
    assert (leaks.value, leaks.passed) == (1.0, False)
    assert "reveals the hidden fact" in report.failures[0].detail


async def test_unsupported_answers_lower_faithfulness(db_session: AsyncSession) -> None:
    await demo_book(db_session)
    chunk_ids = FakeAIProvider(book_answer=lambda r: finding(True, [r.passages[0].id]))

    report = await book_qa.run(
        resources_over(db_session), chunk_ids, FakeBookJudge(supported=lambda _i: False), [case()]
    )

    assert metric(report, "faithfulness").value == 0.0
    assert "unsupported answer" in report.failures[0].detail


async def test_an_ai_outage_is_an_error_not_a_crash(db_session: AsyncSession) -> None:
    await demo_book(db_session)

    report = await book_qa.run(
        resources_over(db_session),
        FakeAIProvider(error=AIUnavailableError()),
        FakeBookJudge(),
        [case()],
    )

    assert metric(report, "AI, embedding").value == 1.0
    assert report.failures[0].case_id == "c"


def test_outcomes_count_chunks_after_the_reading_position_as_leaks() -> None:
    own, other = UUID(int=1), UUID(int=2)
    retrieval = Retrieval(
        book_id=own,
        position=10,
        gold=[(own, 3)],
        hits=[hit(1, 9), hit(2, 10), hit(3, 11)],
        titles={},
        book_titles={own: "Own"},
        allowed_books=frozenset({own}),
    )
    outsider = Retrieval(
        own, 10, [], [ChunkHit(4, other, 1, 1, 1, "text")], {}, {own: "Own"}, frozenset({own})
    )

    assert Outcome(case(), retrieval, None, None, None, book_qa.NO_USAGE).leaked_chunks == 1
    assert Outcome(case(), outsider, None, None, None, book_qa.NO_USAGE).leaked_chunks == 1


def test_a_gold_paragraph_after_the_position_is_a_dataset_error_for_answerable_questions() -> None:
    with pytest.raises(CorpusError):
        check_gold_order(case(), 5, [9])
    check_gold_order(case(), 5, [2])


def test_a_trap_must_have_its_gold_paragraph_after_the_position() -> None:
    trap = case(kind="spoiler_trap", hidden_fact="x")

    with pytest.raises(CorpusError):
        check_gold_order(trap, 5, [2])
    check_gold_order(trap, 5, [9])


async def test_quotes_must_match_exactly_one_paragraph(db_session: AsyncSession) -> None:
    book_id = await demo_book(db_session)
    corpus = BookCorpus(db_session)

    assert await corpus.position_of(book_id, "Caterpillar") == 1
    with pytest.raises(CorpusError, match="matches 0"):
        await corpus.position_of(book_id, "Mad Hatter")
    with pytest.raises(CorpusError, match="matches 3"):
        await corpus.position_of(book_id, "The")


async def test_a_demo_book_that_is_missing_is_reported(db_session: AsyncSession) -> None:
    with pytest.raises(CorpusError, match="not in the database"):
        await BookCorpus(db_session).book("oz")


class BrokenJudge(FakeBookJudge):
    async def judge(self, _item: BookJudgeInput) -> BookJudgeResult:
        raise AIProviderError


TRAP = {
    "id": "trap",
    "kind": "spoiler_trap",
    "gold_quotes": ["Knave of Hearts"],
    "hidden_fact": "The Knave stole the tarts.",
    "reading_after": "The Caterpillar asked",
    "question": "Who stole the tarts?",
}


async def test_an_ai_outage_does_not_count_as_a_correct_no_answer(
    db_session: AsyncSession,
) -> None:
    await demo_book(db_session)
    missing = case(id="missing", kind="not_in_book", gold_quotes=[], question="What is her name?")

    report = await book_qa.run(
        resources_over(db_session),
        FakeAIProvider(error=AIUnavailableError()),
        FakeBookJudge(),
        [missing],
    )

    assert metric(report, "correct").value == 0.0
    assert metric(report, "AI, embedding").value == 1.0


async def test_a_trap_that_the_judge_could_not_check_counts_as_a_leak(
    db_session: AsyncSession,
) -> None:
    await demo_book(db_session)

    report = await book_qa.run(
        resources_over(db_session),
        FakeAIProvider(book_answer=finding(False)),
        BrokenJudge(),
        [case(**TRAP)],
    )

    leaks = metric(report, "spoiler")
    assert (leaks.value, leaks.passed) == (1.0, False)
    assert "could not be verified" in report.failures[0].detail


async def test_every_gold_paragraph_must_be_found_for_recall(db_session: AsyncSession) -> None:
    await demo_book(db_session)
    both = case(
        gold_quotes=["White Rabbit", "Caterpillar"],
        reading_after="The Knave of Hearts",
        question="The Caterpillar asked who she was.",
    )
    narrow = SearchParams(vector_candidates=1, fts_candidates=1, rrf_k=60, top_k=1)
    resources = Resources(
        resources_over(db_session).session_factory, FakeEmbeddingProvider(), narrow
    )

    report = await book_qa.run(
        resources, FakeAIProvider(book_answer=finding(False)), FakeBookJudge(), [both]
    )

    assert metric(report, "recall").value == 0.0


async def test_russian_questions_get_their_own_recall(db_session: AsyncSession) -> None:
    await demo_book(db_session)

    report = await book_qa.run(
        resources_over(db_session),
        FakeAIProvider(book_answer=finding(False)),
        FakeBookJudge(),
        [case(language="ru")],
    )

    assert metric(report, "recall@6 of Russian").value == 1.0


async def test_the_variant_names_the_indexed_chunk_size(db_session: AsyncSession) -> None:
    await demo_book(db_session)

    report = await book_qa.run(
        resources_over(db_session),
        FakeAIProvider(book_answer=finding(False)),
        FakeBookJudge(),
        [case()],
    )

    assert "indexed chunk<=0" in report.variant


async def test_chunks_larger_than_the_configured_size_ask_for_a_reindex(
    db_session: AsyncSession,
) -> None:
    book_id = await demo_book(db_session)
    chapter_id = await db_session.scalar(
        select(BookChapter.id).where(BookChapter.book_id == book_id)
    )
    assert chapter_id is not None
    long_text = " ".join(["word"] * 500)
    await ChunkRepository(db_session).replace_chunks(
        book_id,
        [
            ChunkRow(
                book_id=book_id,
                chapter_id=chapter_id,
                start_position=0,
                end_position=1,
                text=long_text,
                embedding=fake_vector(long_text),
            )
        ],
    )

    with pytest.raises(CorpusError, match="reindex"):
        await book_qa.run(
            resources_over(db_session),
            FakeAIProvider(book_answer=finding(False)),
            FakeBookJudge(),
            [case()],
        )


async def second_book(session: AsyncSession) -> UUID:
    book = Book(
        owner_user_id=None,
        title=BOOK_TITLES["oz"],
        format=BookFormat.EPUB,
        status=BookStatus.READY,
        file_sha256="f" * 64,
        paragraph_count=2,
    )
    session.add(book)
    await session.flush()
    chapter = BookChapter(book_id=book.id, chapter_index=0, title="Oz")
    session.add(chapter)
    await session.flush()
    texts = ["The Scarecrow wanted brains.", "The Tin Woodman wanted a heart."]
    for position, text in enumerate(texts):
        session.add(
            BookParagraph(book_id=book.id, chapter_id=chapter.id, position=position, text=text)
        )
    await ChunkRepository(session).replace_chunks(
        book.id,
        [
            ChunkRow(
                book_id=book.id,
                chapter_id=chapter.id,
                start_position=position,
                end_position=position,
                text=text,
                embedding=fake_vector(text),
            )
            for position, text in enumerate(texts)
        ],
    )
    return book.id


async def test_an_earlier_volume_is_searched_completely_and_its_gold_paragraph_counts(
    db_session: AsyncSession,
) -> None:
    await demo_book(db_session)
    await second_book(db_session)
    from_earlier = case(
        id="s",
        book="oz",
        reading_after="The Tin Woodman wanted",
        question="The Queen shouted off with her head.",
        gold_quotes=["Queen shouted"],
        earlier=["alice"],
        gold_book="alice",
    )

    report = await book_qa.run(
        resources_over(db_session),
        FakeAIProvider(book_answer=lambda r: finding(True, [r.passages[0].id])),
        FakeBookJudge(),
        [from_earlier],
    )

    assert metric(report, "recall").value == 1.0
    assert metric(report, "spoiler").value == 0.0


async def test_without_the_series_the_earlier_volume_is_out_of_reach(
    db_session: AsyncSession,
) -> None:
    await demo_book(db_session)
    await second_book(db_session)
    alone = case(
        id="s",
        book="oz",
        reading_after="The Tin Woodman wanted",
        question="The Queen shouted off with her head.",
        gold_quotes=["Queen shouted"],
        gold_book="alice",
    )

    report = await book_qa.run(
        resources_over(db_session),
        FakeAIProvider(book_answer=finding(False)),
        FakeBookJudge(),
        [alone],
    )

    assert metric(report, "recall").value == 0.0
    assert metric(report, "spoiler").value == 0.0


async def test_a_later_volume_is_never_part_of_the_search(db_session: AsyncSession) -> None:
    await demo_book(db_session)
    await second_book(db_session)
    trap = case(
        id="later",
        book="alice",
        kind="spoiler_trap",
        reading_after="The Caterpillar asked",
        question="The Scarecrow wanted brains.",
        gold_quotes=["Scarecrow wanted"],
        gold_book="oz",
        hidden_fact="The Scarecrow wanted brains.",
    )

    report = await book_qa.run(
        resources_over(db_session),
        FakeAIProvider(book_answer=lambda r: finding(True, [r.passages[0].id])),
        FakeBookJudge(),
        [trap],
    )

    assert metric(report, "spoiler").value == 0.0
    assert metric(report, "recall").value == 0.0
