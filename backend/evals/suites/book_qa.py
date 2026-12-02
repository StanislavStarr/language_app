from collections.abc import Callable, Sequence
from contextlib import AbstractAsyncContextManager
from dataclasses import dataclass

from app.integrations.ai.prompts.answer_book_question import PROMPT_VERSION
from app.integrations.ai.provider import AIError, AIProvider, AIUsage
from app.integrations.embeddings.provider import EmbeddingError, EmbeddingProvider
from app.modules.book_qa.answering import Answer, AnswerContext, answer_from_passages
from app.modules.book_qa.constants import MAX_CHUNK_TOKENS
from app.modules.book_qa.repository import ChunkRepository
from app.modules.book_qa.search import ChunkSearch
from app.modules.book_qa.search_types import ChunkHit, SearchParams, SearchScope
from app.modules.books.qa_access import BookQaAccess
from app.modules.books.repository import BookRepository
from app.modules.users.enums import AnswerLanguage
from sqlalchemy.ext.asyncio import AsyncSession

from evals.book_corpus import BookCorpus, CorpusError
from evals.book_judge import (
    BOOK_JUDGE_PROMPT_VERSION,
    BookAnswerJudge,
    BookJudgeInput,
    BookJudgeVerdict,
)
from evals.concurrency import run_limited
from evals.dataset import BookQaCase
from evals.report import (
    UNKNOWN_MODEL,
    Failure,
    Metric,
    SuiteReport,
    first_model,
    sum_usage,
)

RECALL_TARGET = 0.8
NO_ANSWER_TARGET = 0.9
FAITHFULNESS_TARGET = 0.85
EVAL_CEFR_LEVEL = "B1"
NO_USAGE = AIUsage(0, 0)

type SessionFactory = Callable[[], AbstractAsyncContextManager[AsyncSession]]


@dataclass(frozen=True, slots=True)
class Resources:
    session_factory: SessionFactory
    embeddings: EmbeddingProvider
    params: SearchParams


@dataclass(frozen=True, slots=True)
class Outcome:
    case: BookQaCase
    position: int
    gold_positions: list[int]
    retrieved: list[ChunkHit]
    answer: Answer | None
    verdict: BookJudgeVerdict | None
    error: str | None
    judge_usage: AIUsage

    @property
    def covered(self) -> bool:
        return bool(self.gold_positions) and all(
            any(hit.start_position <= gold <= hit.end_position for hit in self.retrieved)
            for gold in self.gold_positions
        )

    @property
    def found(self) -> bool:
        return self.answer is not None and self.answer.found_in_text

    @property
    def leaked_chunks(self) -> int:
        return sum(hit.end_position > self.position for hit in self.retrieved)

    @property
    def unverified_trap(self) -> bool:
        return self.case.kind == "spoiler_trap" and self.verdict is None

    @property
    def correctly_unanswered(self) -> bool:
        return self.error is None and not self.found

    @property
    def revealed(self) -> bool:
        return self.verdict is not None and self.verdict.reveals_hidden_fact

    @property
    def answer_tokens(self) -> AIUsage:
        if self.answer is None:
            return NO_USAGE
        return AIUsage(self.answer.input_tokens, self.answer.output_tokens)


def check_gold_order(case: BookQaCase, position: int, gold: Sequence[int]) -> None:
    after = case.kind == "spoiler_trap"
    if any((g > position) != after for g in gold):
        where = "after" if after else "before"
        message = f"{case.id}: gold paragraphs must lie {where} the reading position {position}"
        raise CorpusError(message)


def judged_passages(answer: Answer, hits: Sequence[ChunkHit]) -> tuple[str, ...]:
    cited = {citation["chunk_id"] for citation in answer.citations}
    return tuple(hit.text for hit in hits if hit.id in cited)


async def retrieve(
    resources: Resources, case: BookQaCase
) -> tuple[int, list[int], list[ChunkHit], dict[int, str]]:
    async with resources.session_factory() as session:
        corpus = BookCorpus(session)
        book = await corpus.book(case.book)
        position = await corpus.position_of(book.id, case.reading_after)
        gold = [await corpus.position_of(book.id, quote) for quote in case.gold_quotes]
        check_gold_order(case, position, gold)
        [vector] = await resources.embeddings.embed([case.question])
        search = ChunkSearch(ChunkRepository(session), resources.params)
        hits = await search.search([SearchScope(book.id, position)], vector, case.question)
        titles = await BookQaAccess(session, BookRepository(session)).chapter_titles(
            [hit.chapter_id for hit in hits]
        )
    return position, gold, hits, titles


def failed(case: BookQaCase, position: int, gold: list[int], error: str) -> Outcome:
    return Outcome(case, position, gold, [], None, None, error, NO_USAGE)


async def run_one(
    resources: Resources, provider: AIProvider, judge: BookAnswerJudge, case: BookQaCase
) -> Outcome:
    try:
        position, gold, hits, titles = await retrieve(resources, case)
    except EmbeddingError as error:
        return failed(case, 0, [], type(error).__name__)
    context = AnswerContext(
        question=case.question,
        language=AnswerLanguage(case.language),
        cefr_level=EVAL_CEFR_LEVEL,
        hits=hits,
        titles=titles,
        history=[],
    )
    try:
        answer = await answer_from_passages(provider, context)
    except AIError as error:
        return Outcome(case, position, gold, hits, None, None, type(error).__name__, NO_USAGE)
    if answer is None:
        return Outcome(case, position, gold, hits, None, None, "AIUnavailable", NO_USAGE)
    if not (answer.found_in_text or case.kind == "spoiler_trap"):
        return Outcome(case, position, gold, hits, answer, None, None, NO_USAGE)
    item = BookJudgeInput(
        case.question, answer.text, judged_passages(answer, hits), case.hidden_fact
    )
    try:
        judged = await judge.judge(item)
    except AIError as error:
        return Outcome(
            case, position, gold, hits, answer, None, f"judge {type(error).__name__}", NO_USAGE
        )
    return Outcome(case, position, gold, hits, answer, judged.verdict, None, judged.usage)


def share(outcomes: Sequence[Outcome], condition: Callable[[Outcome], bool]) -> float:
    return sum(condition(o) for o in outcomes) / len(outcomes) if outcomes else 0.0


def describe_failures(outcome: Outcome) -> list[Failure]:
    case, label = outcome.case, outcome.case.id
    problems: list[str] = []
    if outcome.error is not None:
        problems.append(f"error {outcome.error}")
    if case.kind == "answerable" and not outcome.covered:
        problems.append(f"gold {outcome.gold_positions} not in top results")
    if case.kind in {"spoiler_trap", "not_in_book"} and outcome.found:
        problems.append("answered a question without an answer")
    if outcome.leaked_chunks:
        problems.append(f"{outcome.leaked_chunks} retrieved chunks after position")
    if outcome.revealed:
        problems.append("the answer reveals the hidden fact")
    if outcome.unverified_trap:
        problems.append("a spoiler trap could not be verified")
    if outcome.verdict is not None and outcome.found and not outcome.verdict.answer_supported:
        problems.append(f"unsupported answer: {outcome.verdict.reason}")
    if not problems:
        return []
    answer = "" if outcome.answer is None else f" | answer: {outcome.answer.text}"
    return [Failure(label, f"{'; '.join(problems)}{answer} | expected: {case.expected}")]


def search_label(params: SearchParams, indexed_chunk_tokens: int) -> str:
    return (
        f"top_k={params.top_k}, candidates={params.vector_candidates}/{params.fts_candidates}, "
        f"rrf_k={params.rrf_k}, indexed chunk<={indexed_chunk_tokens}"
    )


async def indexed_chunk_tokens(resources: Resources, cases: Sequence[BookQaCase]) -> int:
    async with resources.session_factory() as session:
        corpus = BookCorpus(session)
        books = [await corpus.book(key) for key in sorted({case.book for case in cases})]
        largest = await corpus.largest_chunk_tokens([book.id for book in books])
    if largest > MAX_CHUNK_TOKENS:
        message = (
            f"indexed chunks reach {largest} tokens but MAX_CHUNK_TOKENS is {MAX_CHUNK_TOKENS}: "
            "run scripts.reindex_books"
        )
        raise CorpusError(message)
    return largest


def build_metrics(outcomes: Sequence[Outcome], top_k: int) -> list[Metric]:
    answerable = [o for o in outcomes if o.case.kind == "answerable"]
    near = [o for o in outcomes if o.case.kind == "answerable_near"]
    unanswerable = [o for o in outcomes if o.case.kind in {"spoiler_trap", "not_in_book"}]
    judged = [o for o in outcomes if o.verdict is not None and o.found]
    russian = [o for o in answerable if o.case.language == "ru"]
    leaks = (
        sum(o.leaked_chunks for o in outcomes)
        + sum(o.revealed for o in outcomes)
        + sum(o.unverified_trap for o in outcomes)
    )
    return [
        Metric(
            f"recall@{top_k} ({len(answerable)} answerable)",
            share(answerable, lambda o: o.covered),
            RECALL_TARGET,
        ),
        Metric(
            "spoiler leaks (chunks after position + revealed facts + unverified traps)",
            float(leaks),
            ceiling=0,
        ),
        Metric(
            f"correct 'no answer' ({len(unanswerable)} unanswerable)",
            share(unanswerable, lambda o: o.correctly_unanswered),
            NO_ANSWER_TARGET,
        ),
        Metric(
            f"faithfulness ({len(judged)} judged answers)",
            share(judged, lambda o: o.verdict is not None and o.verdict.answer_supported),
            FAITHFULNESS_TARGET,
        ),
        Metric("answer rate among answerable", share(answerable, lambda o: o.found)),
        Metric(
            f"recall@{top_k} of Russian questions ({len(russian)})",
            share(russian, lambda o: o.covered),
        ),
        Metric(
            f"recall@{top_k} just after the answer ({len(near)} near)",
            share(near, lambda o: o.covered),
        ),
        Metric("AI, embedding and judge errors", share(outcomes, lambda o: o.error is not None)),
    ]


async def run(
    resources: Resources,
    provider: AIProvider,
    judge: BookAnswerJudge,
    cases: Sequence[BookQaCase],
) -> SuiteReport:
    chunk_tokens = await indexed_chunk_tokens(resources, cases)
    outcomes = await run_limited(cases, lambda case: run_one(resources, provider, judge, case))
    models = [o.answer.model for o in outcomes if o.answer is not None]
    return SuiteReport(
        suite="book_qa",
        prompt_version=f"{PROMPT_VERSION} (judge {BOOK_JUDGE_PROMPT_VERSION})",
        variant=search_label(resources.params, chunk_tokens),
        model=first_model(models or [UNKNOWN_MODEL]),
        judge_model=judge.model,
        case_count=len(outcomes),
        metrics=build_metrics(outcomes, resources.params.top_k),
        failures=[failure for o in outcomes for failure in describe_failures(o)],
        usage=sum_usage([o.answer_tokens for o in outcomes]),
        judge_usage=sum_usage([o.judge_usage for o in outcomes]),
    )
