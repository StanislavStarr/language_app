from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.nlp.normalization import normalize_text
from app.modules.books.constants import MAX_PHRASAL_VERB_WORDS, MAX_VOCABULARY_WORDS
from app.modules.lexicon.exceptions import PhraseNotAllowedError
from app.modules.lexicon.phrasal_repository import PhrasalVerbRepository


class TextRule(Protocol):
    async def require_addable(self, text: str) -> None: ...


class VocabularyTextRule:
    def __init__(self, phrasal_verbs: PhrasalVerbRepository) -> None:
        self._phrasal_verbs = phrasal_verbs

    async def require_addable(self, text: str) -> None:
        normalized = normalize_text(text)
        words = len(normalized.split(" "))
        if words <= MAX_VOCABULARY_WORDS:
            return
        if words <= MAX_PHRASAL_VERB_WORDS and await self._phrasal_verbs.is_listed(normalized):
            return
        raise PhraseNotAllowedError(text)


def build_vocabulary_text_rule(session: AsyncSession) -> VocabularyTextRule:
    return VocabularyTextRule(PhrasalVerbRepository(session))
