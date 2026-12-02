from collections.abc import Sequence
from dataclasses import dataclass
from uuid import UUID

from app.integrations.ai.calls import call_with_one_retry
from app.integrations.ai.provider import (
    AIProvider,
    AnswerBookQuestionRequest,
    AnswerStyle,
    BookPassage,
    PastQuestion,
)
from app.integrations.ai.schemas.book_answer import BookAnswerOutput
from app.modules.book_qa.constants import SNIPPET_CHARS
from app.modules.book_qa.schemas import CitationData
from app.modules.book_qa.search_types import ChunkHit
from app.modules.users.enums import AnswerLanguage

NOT_FOUND_ANSWERS = {
    AnswerLanguage.EN_SIMPLE: "I could not find the answer in the part of the book you have read.",
    AnswerLanguage.RU: "В прочитанной части книги ответа нет.",  # noqa: RUF001
}
NO_MODEL = "none"
NO_PROMPT = "none"


@dataclass(frozen=True, slots=True)
class Answer:
    text: str
    found_in_text: bool
    citations: list[CitationData]
    model: str
    prompt_version: str
    input_tokens: int
    output_tokens: int


@dataclass(frozen=True, slots=True)
class AnswerContext:
    question: str
    language: AnswerLanguage
    cefr_level: str
    hits: Sequence[ChunkHit]
    titles: dict[int, str]
    history: Sequence[PastQuestion]
    book_id: UUID
    book_titles: dict[UUID, str]


def no_passages_answer(language: AnswerLanguage) -> Answer:
    return Answer(NOT_FOUND_ANSWERS[language], False, [], NO_MODEL, NO_PROMPT, 0, 0)


def answer_style(language: AnswerLanguage) -> AnswerStyle:
    return "ru" if language == AnswerLanguage.RU else "en_simple"


async def answer_from_passages(ai: AIProvider, context: AnswerContext) -> Answer | None:
    if not context.hits:
        return no_passages_answer(context.language)
    request = AnswerBookQuestionRequest(
        question=context.question,
        answer_style=answer_style(context.language),
        cefr_level=context.cefr_level,
        passages=tuple(
            BookPassage(hit.id, passage_label(context, hit), hit.text) for hit in context.hits
        ),
        history=tuple(context.history),
    )
    result = await call_with_one_retry(
        "answer_book_question", lambda: ai.answer_book_question(request)
    )
    if result is None:
        return None
    found, citations = verified_citations(result.value, context)
    return Answer(
        result.value.answer.strip(),
        found,
        citations,
        result.model,
        result.prompt_version,
        result.usage.input_tokens,
        result.usage.output_tokens,
    )


def passage_label(context: AnswerContext, hit: ChunkHit) -> str:
    chapter = context.titles.get(hit.chapter_id, "")
    if hit.book_id == context.book_id:
        return chapter
    volume = context.book_titles.get(hit.book_id, "")
    return f"{volume}: {chapter}" if chapter else volume


def verified_citations(
    output: BookAnswerOutput, context: AnswerContext
) -> tuple[bool, list[CitationData]]:
    by_id = {hit.id: hit for hit in context.hits}
    cited = [
        by_id[chunk_id] for chunk_id in dict.fromkeys(output.cited_chunk_ids) if chunk_id in by_id
    ]
    if not output.found_in_text or not cited:
        return False, []
    return True, [
        CitationData(
            chunk_id=hit.id,
            chapter_title=context.titles.get(hit.chapter_id, ""),
            paragraph_position=hit.start_position,
            snippet=hit.text[:SNIPPET_CHARS],
            book_id=str(hit.book_id),
            book_title=context.book_titles.get(hit.book_id, ""),
        )
        for hit in cited
    ]
