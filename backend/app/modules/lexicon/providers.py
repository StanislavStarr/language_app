from dataclasses import replace

import httpx
import structlog

from app.core.config import Settings
from app.integrations.ai.budget import BudgetedAIProvider, TokenBudget
from app.integrations.ai.openai_provider import OpenAIProvider
from app.integrations.ai.provider import AIProviderError
from app.integrations.ai.tiers import AIProviders
from app.integrations.dictionary.free_dictionary import FreeDictionaryProvider
from app.integrations.nlp.spacy_analyzer import SpacyTextAnalyzer
from app.modules.lexicon.service import LexiconProviders
from app.modules.usage.token_budget import DailyTokenBudget, SessionFactory

logger = structlog.get_logger()


def build_ai_providers(settings: Settings) -> AIProviders:
    try:
        advanced = OpenAIProvider.from_settings(settings)
        basic = (
            OpenAIProvider.from_settings(settings, settings.openai_model_free)
            if settings.openai_model_free
            else advanced
        )
    except AIProviderError:
        logger.warning(
            "ai_not_configured",
            has_api_key=settings.openai_api_key is not None,
            has_model=bool(settings.openai_model),
            has_free_model=bool(settings.openai_model_free),
        )
        return AIProviders(basic=None, advanced=None)
    return AIProviders(basic=basic, advanced=advanced)


def build_lexicon_providers(settings: Settings, http_client: httpx.AsyncClient) -> LexiconProviders:
    return LexiconProviders(
        analyzer=SpacyTextAnalyzer(),
        dictionary=FreeDictionaryProvider(http_client),
        ai=build_ai_providers(settings),
    )


def with_token_budget(
    providers: LexiconProviders, session_factory: SessionFactory, settings: Settings
) -> LexiconProviders:
    budget = DailyTokenBudget(session_factory, settings.ai_daily_token_budget)
    return replace(providers, ai=budgeted(providers.ai, budget))


def budgeted(providers: AIProviders, budget: TokenBudget) -> AIProviders:
    return AIProviders(
        basic=BudgetedAIProvider(providers.basic, budget) if providers.basic else None,
        advanced=BudgetedAIProvider(providers.advanced, budget) if providers.advanced else None,
    )
