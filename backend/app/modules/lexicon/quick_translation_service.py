from uuid import UUID

from app.integrations.nlp.provider import TextAnalyzer
from app.modules.books.selection_service import BookSelecting
from app.modules.languages.service import LanguageService
from app.modules.lexicon.lexeme_finder import LexemeFinder
from app.modules.lexicon.lookup_target import build_target_at
from app.modules.lexicon.repository import LexemeRepository
from app.modules.lexicon.schemas import (
    MAX_CONTEXT_LENGTH,
    QuickTranslationRequest,
    QuickTranslationResponse,
)

MAX_QUICK_TRANSLATION_WORDS = 1
MEANINGS_SCANNED = 10


class QuickTranslationService:
    def __init__(
        self,
        repository: LexemeRepository,
        analyzer: TextAnalyzer,
        languages: LanguageService,
        books: BookSelecting,
    ) -> None:
        self._repository = repository
        self._analyzer = analyzer
        self._languages = languages
        self._books = books

    async def translate(
        self, user_id: UUID, request: QuickTranslationRequest
    ) -> QuickTranslationResponse:
        selection = await self._books.select(
            user_id, request, MAX_CONTEXT_LENGTH, MAX_QUICK_TRANSLATION_WORDS
        )
        english = await self._languages.get_language_by_code("en")
        russian = await self._languages.get_language_by_code("ru")
        target = await build_target_at(
            self._analyzer, selection.text, selection.sentence, selection.start_in_sentence
        )
        lexeme = await LexemeFinder(self._repository).find(english.id, target)
        if lexeme is None:
            return QuickTranslationResponse(translation=None)
        meanings = await self._repository.list_meanings(lexeme.id, russian.id, 0, MEANINGS_SCANNED)
        translation = next(
            (meaning.translations[0].text for meaning in meanings if meaning.translations), None
        )
        return QuickTranslationResponse(translation=translation)
