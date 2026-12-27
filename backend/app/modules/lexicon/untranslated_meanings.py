from collections.abc import Sequence
from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.lexicon.enums import LexemeType
from app.modules.lexicon.models import Lexeme, Meaning, PhrasalVerb
from app.modules.lexicon.phrasal_verbs import MAIN_MEANINGS_PER_EXPRESSION
from app.modules.lexicon.study_readiness import translated_meaning_ids


@dataclass(frozen=True, slots=True)
class UntranslatedMeaning:
    lexeme_id: int
    meaning_id: int


class UntranslatedMeaningRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def of_phrasal_verbs(self, language_id: int) -> list[UntranslatedMeaning]:
        position = (
            func.row_number()
            .over(partition_by=Meaning.lexeme_id, order_by=(Meaning.sense_order, Meaning.id))
            .label("position")
        )
        ranked = (
            select(
                Meaning.lexeme_id.label("lexeme_id"),
                Meaning.id.label("meaning_id"),
                PhrasalVerb.frequency_rank.label("frequency_rank"),
                position,
            )
            .join(PhrasalVerb, PhrasalVerb.lexeme_id == Meaning.lexeme_id)
            .subquery()
        )
        rows = await self._session.execute(
            select(ranked.c.lexeme_id, ranked.c.meaning_id)
            .where(
                ranked.c.position <= MAIN_MEANINGS_PER_EXPRESSION,
                ranked.c.meaning_id.not_in(translated_meaning_ids(language_id)),
            )
            .order_by(ranked.c.frequency_rank, ranked.c.position)
        )
        return [UntranslatedMeaning(lexeme_id, meaning_id) for lexeme_id, meaning_id in rows.all()]

    async def of_frequent_words(self, language_id: int, top_n: int) -> list[UntranslatedMeaning]:
        rows = await self._session.execute(
            select(Meaning.lexeme_id, Meaning.id)
            .join(Lexeme, Lexeme.id == Meaning.lexeme_id)
            .where(
                Lexeme.type == LexemeType.WORD,
                Lexeme.frequency_rank <= top_n,
                Meaning.id.not_in(translated_meaning_ids(language_id)),
            )
            .order_by(Lexeme.frequency_rank, Meaning.sense_order, Meaning.id)
        )
        return [UntranslatedMeaning(lexeme_id, meaning_id) for lexeme_id, meaning_id in rows.all()]

    async def load(
        self, lexeme_id: int, meaning_ids: Sequence[int]
    ) -> tuple[Lexeme, list[Meaning]] | None:
        lexeme = await self._session.get(Lexeme, lexeme_id)
        if lexeme is None:
            return None
        meanings = await self._session.scalars(
            select(Meaning)
            .where(Meaning.lexeme_id == lexeme_id, Meaning.id.in_(meaning_ids))
            .order_by(Meaning.sense_order, Meaning.id)
        )
        return lexeme, list(meanings)
