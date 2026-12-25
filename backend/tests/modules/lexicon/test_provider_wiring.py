from collections.abc import AsyncIterator

import httpx
import pytest
from app.core.config import Settings
from app.integrations.ai.openai_provider import OpenAIProvider
from app.integrations.ai.tiers import AIProviders
from app.integrations.dictionary.free_dictionary import FreeDictionaryProvider
from app.integrations.nlp.spacy_analyzer import SpacyTextAnalyzer
from app.modules.lexicon.providers import build_ai_providers, build_lexicon_providers
from pydantic import SecretStr


@pytest.fixture
async def http_client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient() as client:
        yield client


def settings_with(key: str | None, model: str | None, free_model: str | None = None) -> Settings:
    return Settings(
        openai_api_key=SecretStr(key) if key else None,
        openai_model=model,
        openai_model_free=free_model,
        _env_file=None,
    )


def test_ai_is_not_configured_without_an_api_key() -> None:
    assert build_ai_providers(settings_with(None, "test-model")) == AIProviders(None, None)


def test_ai_is_not_configured_without_a_model() -> None:
    assert build_ai_providers(settings_with("test-key", None)) == AIProviders(None, None)


def test_one_model_serves_both_plans_when_no_free_model_is_set() -> None:
    providers = build_ai_providers(settings_with("test-key", "test-model"))

    assert isinstance(providers.advanced, OpenAIProvider)
    assert providers.basic is providers.advanced


def test_the_free_plan_gets_its_own_cheaper_model() -> None:
    providers = build_ai_providers(settings_with("test-key", "big-model", "small-model"))

    assert isinstance(providers.basic, OpenAIProvider)
    assert isinstance(providers.advanced, OpenAIProvider)
    assert providers.basic._model == "small-model"
    assert providers.advanced._model == "big-model"


def test_lexicon_providers_use_real_analyzer_and_dictionary(http_client: httpx.AsyncClient) -> None:
    providers = build_lexicon_providers(settings_with("test-key", "test-model"), http_client)

    assert isinstance(providers.analyzer, SpacyTextAnalyzer)
    assert isinstance(providers.dictionary, FreeDictionaryProvider)
    assert isinstance(providers.ai.advanced, OpenAIProvider)
