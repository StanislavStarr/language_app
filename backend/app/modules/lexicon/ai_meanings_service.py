from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.ai.calls import call_with_one_retry
from app.integrations.ai.provider import GenerateFallbackMeaningsRequest
from app.modules.languages.service import LanguageService
from app.modules.lexicon.enums import LexiconSource
from app.modules.lexicon.exceptions import AiTemporarilyUnavailableError
from app.modules.lexicon.lexeme_guard import require_lexeme
from app.modules.lexicon.lexeme_sources import limited, meaning_key
from app.modules.lexicon.meaning_translator import MeaningTranslator
from app.modules.lexicon.part_of_speech import to_part_of_speech
from app.modules.lexicon.repository import LexemeRepository, NewMeaning
from app.modules.lexicon.schemas import AiMeaningsRequest, MeaningResponse, MeaningsPage
from app.modules.lexicon.service import MAX_LEXEME_MEANINGS, LexiconProviders
from app.modules.usage.ai_choice import provider_for_plan, require_premium
from app.modules.usage.enums import UsageKind
from app.modules.usage.service import UsageService
from app.modules.users.models import User


class AiMeaningsService:
    def __init__(
        self,
        session: AsyncSession,
        repository: LexemeRepository,
        providers: LexiconProviders,
        usage: UsageService,
        languages: LanguageService,
    ) -> None:
        self._session = session
        self._repository = repository
        self._providers = providers
        self._usage = usage
        self._languages = languages

    async def generate_ai_meanings(
        self, user: User, lexeme_id: int, request: AiMeaningsRequest
    ) -> MeaningsPage:
        require_premium(user.plan, UsageKind.AI_LOOKUP)
        lexeme = await require_lexeme(self._repository, lexeme_id)
        provider = provider_for_plan(self._providers.ai, user.plan)
        if provider is None:
            raise AiTemporarilyUnavailableError
        await self._usage.consume(user.id, user.plan, UsageKind.AI_LOOKUP)
        result = await call_with_one_retry(
            "fallback_meanings",
            lambda: provider.generate_fallback_meanings(
                GenerateFallbackMeaningsRequest(lexeme.text, request.context_sentence)
            ),
        )
        if result is None:
            raise AiTemporarilyUnavailableError
        russian = await self._languages.get_language_by_code("ru")
        await self._repository.lock_meanings(lexeme_id)
        existing = await self._repository.list_meanings(
            lexeme_id, russian.id, 0, MAX_LEXEME_MEANINGS
        )
        known = {meaning_key(meaning.part_of_speech, meaning.gloss) for meaning in existing}
        fresh = [
            meaning
            for meaning in limited(
                [
                    NewMeaning(to_part_of_speech(item.part_of_speech), item.gloss.strip())
                    for item in result.value.meanings
                ]
            )
            if meaning_key(meaning.part_of_speech, meaning.gloss) not in known
        ]
        created = await self._repository.add_meanings(lexeme_id, LexiconSource.AI, fresh)
        translations = await MeaningTranslator(self._repository, russian.id).translate(
            provider, lexeme, created
        )
        await self._session.commit()
        return MeaningsPage(
            meanings=[
                MeaningResponse(
                    id=meaning.id,
                    part_of_speech=meaning.part_of_speech,
                    gloss=meaning.gloss,
                    translations=translations.get(meaning.id, []),
                )
                for meaning in created
            ],
            has_more=False,
        )
