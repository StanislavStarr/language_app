import pytest
from app.integrations.ai.budget import BudgetedAIProvider
from app.integrations.ai.provider import AIUnavailableError, AnswerBookQuestionRequest
from app.integrations.ai.schemas.book_answer import BookAnswerOutput

from tests.fakes.fake_ai_provider import FakeAIProvider

REQUEST = AnswerBookQuestionRequest("Who?", "en_simple", "B1", (), ())
ANSWER = BookAnswerOutput(answer="Alice.", found_in_text=True, cited_chunk_ids=[])
TOKENS_PER_CALL = 15


class MemoryBudget:
    def __init__(self, *, exhausted: bool = False) -> None:
        self.exhausted = exhausted
        self.spent: list[int] = []

    async def is_exhausted(self) -> bool:
        return self.exhausted

    async def spend(self, tokens: int) -> None:
        self.spent.append(tokens)


async def test_the_tokens_of_every_call_are_spent() -> None:
    budget = MemoryBudget()
    provider = BudgetedAIProvider(FakeAIProvider(book_answer=ANSWER), budget)

    result = await provider.answer_book_question(REQUEST)

    assert result.value == ANSWER
    assert budget.spent == [TOKENS_PER_CALL]


async def test_an_exhausted_budget_stops_the_call_before_it_is_made() -> None:
    inner = FakeAIProvider(book_answer=ANSWER)
    budget = MemoryBudget(exhausted=True)
    provider = BudgetedAIProvider(inner, budget)

    with pytest.raises(AIUnavailableError):
        await provider.answer_book_question(REQUEST)

    assert inner.calls == []
    assert budget.spent == []


async def test_a_failed_call_spends_nothing() -> None:
    budget = MemoryBudget()
    provider = BudgetedAIProvider(FakeAIProvider(error=AIUnavailableError("down")), budget)

    with pytest.raises(AIUnavailableError):
        await provider.answer_book_question(REQUEST)

    assert budget.spent == []
