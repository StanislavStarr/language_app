from collections.abc import AsyncIterator

import httpx
import pytest
from app.core.config import Settings
from app.integrations.ai.openai_provider import OpenAIProvider
from app.integrations.dictionary.free_dictionary import FreeDictionaryProvider
from app.integrations.nlp.spacy_analyzer import SpacyTextAnalyzer
from app.modules.lexicon.providers import build_ai_provider, build_lexicon_providers
from pydantic import SecretStr


@pytest.fixture
async def http_client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient() as client:
        yield client


def settings_with(key: str | None, model: str | None) -> Settings:
    return Settings(
        openai_api_key=SecretStr(key) if key else None, openai_model=model, _env_file=None
    )


def test_ai_is_not_configured_without_an_api_key() -> None:
    assert build_ai_provider(settings_with(None, "test-model")) is None


def test_ai_is_not_configured_without_a_model() -> None:
    assert build_ai_provider(settings_with("test-key", None)) is None


def test_ai_is_built_when_key_and_model_are_set() -> None:
    assert isinstance(build_ai_provider(settings_with("test-key", "test-model")), OpenAIProvider)


def test_lexicon_providers_use_real_analyzer_and_dictionary(http_client: httpx.AsyncClient) -> None:
    providers = build_lexicon_providers(settings_with("test-key", "test-model"), http_client)

    assert isinstance(providers.analyzer, SpacyTextAnalyzer)
    assert isinstance(providers.dictionary, FreeDictionaryProvider)
    assert isinstance(providers.ai, OpenAIProvider)
