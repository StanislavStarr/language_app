from collections.abc import Awaitable, Callable
from typing import Protocol

from app.integrations.ai.provider import (
    AIProvider,
    AIResult,
    AIUnavailableError,
    AnswerBookQuestionRequest,
    GenerateFallbackMeaningsRequest,
    GenerateMeaningContentRequest,
    SelectSenseRequest,
    TranslateMeaningsRequest,
    TranslateTextRequest,
)
from app.integrations.ai.schemas.book_answer import BookAnswerOutput
from app.integrations.ai.schemas.fallback_meanings import FallbackMeaningsOutput
from app.integrations.ai.schemas.meaning_content import MeaningContentOutput
from app.integrations.ai.schemas.sense_selection import SenseSelectionOutput
from app.integrations.ai.schemas.text_translation import TextTranslationOutput
from app.integrations.ai.schemas.translations import TranslationsOutput


class TokenBudget(Protocol):
    async def is_exhausted(self) -> bool: ...

    async def spend(self, tokens: int) -> None: ...


class BudgetedAIProvider:
    def __init__(self, inner: AIProvider, budget: TokenBudget) -> None:
        self._inner = inner
        self._budget = budget

    async def select_sense(self, request: SelectSenseRequest) -> AIResult[SenseSelectionOutput]:
        return await self._within_budget(lambda: self._inner.select_sense(request))

    async def generate_meaning_content(
        self, request: GenerateMeaningContentRequest
    ) -> AIResult[MeaningContentOutput]:
        return await self._within_budget(lambda: self._inner.generate_meaning_content(request))

    async def translate_meanings(
        self, request: TranslateMeaningsRequest
    ) -> AIResult[TranslationsOutput]:
        return await self._within_budget(lambda: self._inner.translate_meanings(request))

    async def generate_fallback_meanings(
        self, request: GenerateFallbackMeaningsRequest
    ) -> AIResult[FallbackMeaningsOutput]:
        return await self._within_budget(lambda: self._inner.generate_fallback_meanings(request))

    async def translate_text(
        self, request: TranslateTextRequest
    ) -> AIResult[TextTranslationOutput]:
        return await self._within_budget(lambda: self._inner.translate_text(request))

    async def answer_book_question(
        self, request: AnswerBookQuestionRequest
    ) -> AIResult[BookAnswerOutput]:
        return await self._within_budget(lambda: self._inner.answer_book_question(request))

    async def _within_budget[Output](
        self, call: Callable[[], Awaitable[AIResult[Output]]]
    ) -> AIResult[Output]:
        if await self._budget.is_exhausted():
            message = "the daily AI token budget is exhausted"
            raise AIUnavailableError(message)
        result = await call()
        await self._budget.spend(result.usage.input_tokens + result.usage.output_tokens)
        return result
