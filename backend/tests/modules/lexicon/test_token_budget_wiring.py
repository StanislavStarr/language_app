import httpx
from app.core.config import Settings
from app.integrations.ai.budget import BudgetedAIProvider
from app.integrations.ai.tiers import AIProviders
from app.integrations.dictionary.free_dictionary import FreeDictionaryProvider
from app.integrations.nlp.spacy_analyzer import SpacyTextAnalyzer
from app.modules.lexicon.providers import with_token_budget
from app.modules.lexicon.service import LexiconProviders
from tests.fakes.ai_providers import same_ai_for_every_plan
from tests.fakes.fake_ai_provider import FakeAIProvider


def providers_with(ai: AIProviders) -> LexiconProviders:
    return LexiconProviders(
        analyzer=SpacyTextAnalyzer(), dictionary=FreeDictionaryProvider(httpx.AsyncClient()), ai=ai
    )


def budgeted(ai: AIProviders) -> AIProviders:
    return with_token_budget(providers_with(ai), lambda: None, Settings()).ai  # type: ignore[arg-type,return-value]


def test_a_configured_ai_provider_is_wrapped_by_the_budget() -> None:
    wrapped = budgeted(same_ai_for_every_plan(FakeAIProvider()))

    assert isinstance(wrapped.basic, BudgetedAIProvider)
    assert isinstance(wrapped.advanced, BudgetedAIProvider)


def test_each_plan_keeps_its_own_provider_under_the_same_budget() -> None:
    wrapped = budgeted(AIProviders(basic=FakeAIProvider(), advanced=FakeAIProvider()))

    assert isinstance(wrapped.basic, BudgetedAIProvider)
    assert isinstance(wrapped.advanced, BudgetedAIProvider)
    assert wrapped.basic is not wrapped.advanced


def test_without_an_ai_provider_nothing_is_wrapped() -> None:
    assert budgeted(AIProviders(basic=None, advanced=None)) == AIProviders(None, None)
