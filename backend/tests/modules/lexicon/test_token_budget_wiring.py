import httpx
from app.core.config import Settings
from app.integrations.ai.budget import BudgetedAIProvider
from app.integrations.dictionary.free_dictionary import FreeDictionaryProvider
from app.integrations.nlp.spacy_analyzer import SpacyTextAnalyzer
from app.modules.lexicon.providers import with_token_budget
from app.modules.lexicon.service import LexiconProviders
from tests.fakes.fake_ai_provider import FakeAIProvider


def providers_with(ai: FakeAIProvider | None) -> LexiconProviders:
    return LexiconProviders(
        analyzer=SpacyTextAnalyzer(), dictionary=FreeDictionaryProvider(httpx.AsyncClient()), ai=ai
    )


def test_a_configured_ai_provider_is_wrapped_by_the_budget() -> None:
    wrapped = with_token_budget(providers_with(FakeAIProvider()), lambda: None, Settings())  # type: ignore[arg-type,return-value]

    assert isinstance(wrapped.ai, BudgetedAIProvider)


def test_without_an_ai_provider_nothing_changes() -> None:
    original = providers_with(None)

    assert with_token_budget(original, lambda: None, Settings()) is original  # type: ignore[arg-type,return-value]
