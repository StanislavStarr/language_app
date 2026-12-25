from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.ai.tiers import AIProviders
from app.integrations.dictionary.provider import DictionaryProvider
from app.integrations.nlp.provider import TextAnalyzer
from app.modules.books.constants import MAX_PHRASAL_VERB_WORDS
from app.modules.books.selection_service import BookSelecting
from app.modules.languages.models import Language
from app.modules.languages.service import LanguageService
from app.modules.lexicon.ai_access import AiAccess
from app.modules.lexicon.enums import LexemeType, LexiconSource
from app.modules.lexicon.lexeme_finder import LexemeFinder
from app.modules.lexicon.lexeme_guard import require_lexeme
from app.modules.lexicon.lexeme_sources import LexemeSources
from app.modules.lexicon.lookup_target import LookupTarget, build_target, build_target_at
from app.modules.lexicon.meaning_translator import MeaningTranslator
from app.modules.lexicon.meaning_views import recommended_first, to_meaning_response
from app.modules.lexicon.models import Lexeme, Meaning
from app.modules.lexicon.repository import LexemeRepository, SimilarityPolicy
from app.modules.lexicon.schemas import (
    MAX_CONTEXT_LENGTH,
    MEANINGS_PAGE_SIZE,
    BookLookup,
    LexemeResponse,
    LookupResponse,
    ManualLookup,
    MeaningsPage,
)
from app.modules.lexicon.sense_choice import SenseChooser
from app.modules.lexicon.vocabulary_text_rule import TextRule
from app.modules.usage.ai_choice import provider_for_plan
from app.modules.usage.service import UsageService
from app.modules.users.models import User

TYPO_SIMILARITY_THRESHOLD = 0.2
TYPO_CONFIDENT_SIMILARITY = 0.35
TYPO_SHORT_WORD_LENGTH = 4
TYPO_MAX_DISTANCE = 2
TYPO_MAX_DISTANCE_SHORT_WORD = 1
MAX_LEXEME_MEANINGS = 50


class SavedMeanings(Protocol):
    async def saved_meaning_ids(self, user_id: UUID, meaning_ids: Sequence[int]) -> set[int]: ...


@dataclass(frozen=True, slots=True)
class LookupCollaborators:
    usage: UsageService
    languages: LanguageService
    saved: SavedMeanings
    books: BookSelecting
    text_rule: TextRule


@dataclass(frozen=True, slots=True)
class LexiconProviders:
    analyzer: TextAnalyzer
    dictionary: DictionaryProvider
    ai: AIProviders


class LookupService:
    def __init__(
        self,
        session: AsyncSession,
        repository: LexemeRepository,
        providers: LexiconProviders,
        collaborators: LookupCollaborators,
    ) -> None:
        self._session = session
        self._repository = repository
        self._providers = providers
        self._usage = collaborators.usage
        self._languages = collaborators.languages
        self._saved = collaborators.saved
        self._books = collaborators.books
        self._text_rule = collaborators.text_rule

    async def lookup(self, user: User, request: ManualLookup | BookLookup) -> LookupResponse:
        user_id = user.id
        english = await self._languages.get_language_by_code("en")
        russian = await self._languages.get_language_by_code("ru")
        target = await self._build_target(user_id, request)
        ai = AiAccess(
            provider_for_plan(self._providers.ai, user.plan), self._usage, user_id, user.plan
        )
        sources = LexemeSources(self._repository, self._providers.dictionary, english.id)
        lexeme = await LexemeFinder(self._repository).find(
            english.id, target
        ) or await sources.from_dictionary(target)
        typo: str | None = None
        if lexeme is None or self._is_unverified_word(lexeme, target):
            typo = await self._typo_suggestion(english, target, lexeme)
        if lexeme is None:
            provider = await ai.premium_provider()
            if provider is not None:
                lexeme = await sources.from_ai(provider, target)
        response = await self._respond(lexeme, target, ai, russian, typo)
        response = await self._with_saved(user_id, response)
        await self._session.commit()
        return response

    async def _build_target(
        self, user_id: UUID, request: ManualLookup | BookLookup
    ) -> LookupTarget:
        analyzer = self._providers.analyzer
        if isinstance(request, ManualLookup):
            await self._text_rule.require_addable(request.text)
            return await build_target(analyzer, request.text, request.context_sentence)
        selection = await self._books.select(
            user_id, request, MAX_CONTEXT_LENGTH, MAX_PHRASAL_VERB_WORDS
        )
        await self._text_rule.require_addable(selection.text)
        return await build_target_at(
            analyzer, selection.text, selection.sentence, selection.start_in_sentence
        )

    async def list_meanings(self, lexeme_id: int, offset: int, limit: int) -> MeaningsPage:
        await require_lexeme(self._repository, lexeme_id)
        russian = await self._languages.get_language_by_code("ru")
        meanings = await self._repository.list_meanings(lexeme_id, russian.id, offset, limit + 1)
        return MeaningsPage(
            meanings=[to_meaning_response(meaning) for meaning in meanings[:limit]],
            has_more=len(meanings) > limit,
        )

    def _is_unverified_word(self, lexeme: Lexeme, target: LookupTarget) -> bool:
        return target.lexeme_type == LexemeType.WORD and lexeme.source != LexiconSource.WIKTIONARY

    async def _typo_suggestion(
        self, english: Language, target: LookupTarget, found: Lexeme | None
    ) -> str | None:
        if target.lexeme_type != LexemeType.WORD:
            return None
        max_distance = (
            TYPO_MAX_DISTANCE_SHORT_WORD
            if len(target.text) <= TYPO_SHORT_WORD_LENGTH
            else TYPO_MAX_DISTANCE
        )
        policy = SimilarityPolicy(
            TYPO_SIMILARITY_THRESHOLD, max_distance, TYPO_CONFIDENT_SIMILARITY
        )
        similar = await self._repository.find_similar(english.id, target.text, policy, 2)
        others = [item for item in similar if found is None or item.lexeme.id != found.id]
        return others[0].lexeme.text if others else None

    async def _respond(
        self,
        lexeme: Lexeme | None,
        target: LookupTarget,
        ai: AiAccess,
        russian: Language,
        typo: str | None,
    ) -> LookupResponse:
        if lexeme is None:
            return LookupResponse(
                lexeme=None,
                recommended=None,
                meanings=[],
                has_more=False,
                user_meaning_ids=[],
                typo_suggestion=typo,
                ai_limited=ai.limit_exceeded,
                context_sentence=target.sentence,
            )
        meanings = await self._repository.list_meanings(
            lexeme.id, russian.id, 0, MAX_LEXEME_MEANINGS
        )
        recommended = None
        if len(meanings) > 1:
            recommended = await SenseChooser(self._repository).choose(ai, lexeme, meanings, target)
        shown = recommended_first(meanings, recommended)[:MEANINGS_PAGE_SIZE]
        added = await self._translate_missing(ai, lexeme, shown, russian)
        return LookupResponse(
            lexeme=LexemeResponse(
                id=lexeme.id,
                text=target.text,
                lemma=lexeme.text,
                ipa=lexeme.ipa,
                audio_url=lexeme.audio_url,
            ),
            recommended=recommended,
            meanings=[to_meaning_response(meaning, added.get(meaning.id, ())) for meaning in shown],
            has_more=len(meanings) > MEANINGS_PAGE_SIZE,
            user_meaning_ids=[],
            typo_suggestion=typo,
            ai_limited=ai.limit_exceeded,
            context_sentence=target.sentence,
        )

    async def _with_saved(self, user_id: UUID, response: LookupResponse) -> LookupResponse:
        saved = await self._saved.saved_meaning_ids(user_id, [m.id for m in response.meanings])
        return response.model_copy(update={"user_meaning_ids": sorted(saved)})

    async def _translate_missing(
        self, ai: AiAccess, lexeme: Lexeme, shown: Sequence[Meaning], russian: Language
    ) -> dict[int, list[str]]:
        missing = [meaning for meaning in shown if not meaning.translations]
        provider = await ai.premium_provider() if missing else None
        if provider is None:
            return {}
        return await MeaningTranslator(self._repository, russian.id).translate(
            provider, lexeme, missing
        )
