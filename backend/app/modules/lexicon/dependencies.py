from typing import Annotated

from fastapi import Depends, Request

from app.core.database import SessionDep
from app.modules.books.selection_service import build_book_selections
from app.modules.languages.dependencies import LanguageServiceDep
from app.modules.lexicon.ai_meanings_service import AiMeaningsService
from app.modules.lexicon.quick_translation_service import QuickTranslationService
from app.modules.lexicon.repository import LexemeRepository
from app.modules.lexicon.service import LexiconProviders, LookupCollaborators, LookupService
from app.modules.lexicon.translation_service import TranslationService
from app.modules.lexicon.vocabulary_text_rule import build_vocabulary_text_rule
from app.modules.usage.dependencies import UsageServiceDep
from app.modules.vocabulary.access import build_vocabulary_access


def get_lexicon_providers(request: Request) -> LexiconProviders:
    providers: LexiconProviders = request.app.state.lexicon_providers
    return providers


type LexiconProvidersDep = Annotated[LexiconProviders, Depends(get_lexicon_providers)]


def get_lookup_service(
    session: SessionDep,
    providers: LexiconProvidersDep,
    usage: UsageServiceDep,
    languages: LanguageServiceDep,
) -> LookupService:
    return LookupService(
        session,
        LexemeRepository(session),
        providers,
        LookupCollaborators(
            usage,
            languages,
            build_vocabulary_access(session),
            build_book_selections(session),
            build_vocabulary_text_rule(session),
        ),
    )


type LookupServiceDep = Annotated[LookupService, Depends(get_lookup_service)]


def get_ai_meanings_service(
    session: SessionDep,
    providers: LexiconProvidersDep,
    usage: UsageServiceDep,
    languages: LanguageServiceDep,
) -> AiMeaningsService:
    return AiMeaningsService(session, LexemeRepository(session), providers, usage, languages)


type AiMeaningsServiceDep = Annotated[AiMeaningsService, Depends(get_ai_meanings_service)]


def get_translation_service(
    session: SessionDep, providers: LexiconProvidersDep, usage: UsageServiceDep
) -> TranslationService:
    return TranslationService(providers, usage, build_book_selections(session))


type TranslationServiceDep = Annotated[TranslationService, Depends(get_translation_service)]


def get_quick_translation_service(
    session: SessionDep, providers: LexiconProvidersDep, languages: LanguageServiceDep
) -> QuickTranslationService:
    return QuickTranslationService(
        LexemeRepository(session), providers.analyzer, languages, build_book_selections(session)
    )


type QuickTranslationServiceDep = Annotated[
    QuickTranslationService, Depends(get_quick_translation_service)
]
