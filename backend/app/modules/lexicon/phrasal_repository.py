from collections.abc import Collection, Sequence

from sqlalchemy import delete, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.lexicon.models import Lexeme, LexemeForm, Meaning, PhrasalVerb


class PhrasalVerbRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def is_listed(self, normalized_text: str) -> bool:
        found = await self._session.scalar(
            select(PhrasalVerb.id)
            .join(Lexeme, Lexeme.id == PhrasalVerb.lexeme_id)
            .outerjoin(LexemeForm, LexemeForm.lexeme_id == Lexeme.id)
            .where(
                or_(
                    Lexeme.normalized_text == normalized_text,
                    LexemeForm.form_normalized == normalized_text,
                )
            )
            .limit(1)
        )
        return found is not None

    async def forms(self, lexeme_ids: Sequence[int]) -> dict[int, list[str]]:
        rows = await self._session.execute(
            select(LexemeForm.lexeme_id, LexemeForm.form_normalized)
            .where(LexemeForm.lexeme_id.in_(lexeme_ids))
            .order_by(LexemeForm.lexeme_id, LexemeForm.form_normalized)
        )
        grouped: dict[int, list[str]] = {}
        for lexeme_id, form in rows.all():
            grouped.setdefault(lexeme_id, []).append(form)
        return grouped

    async def list_with_lexemes(self) -> list[tuple[PhrasalVerb, Lexeme]]:
        rows = await self._session.execute(
            select(PhrasalVerb, Lexeme)
            .join(Lexeme, Lexeme.id == PhrasalVerb.lexeme_id)
            .order_by(PhrasalVerb.frequency_rank)
        )
        return [(verb, lexeme) for verb, lexeme in rows.all()]

    async def main_meanings(
        self, lexeme_ids: Sequence[int], limit: int
    ) -> dict[int, list[Meaning]]:
        position = (
            func.row_number()
            .over(partition_by=Meaning.lexeme_id, order_by=(Meaning.sense_order, Meaning.id))
            .label("position")
        )
        ranked = (
            select(Meaning.id.label("meaning_id"), position)
            .where(Meaning.lexeme_id.in_(lexeme_ids))
            .subquery()
        )
        meanings = await self._session.scalars(
            select(Meaning)
            .join(ranked, ranked.c.meaning_id == Meaning.id)
            .where(ranked.c.position <= limit)
            .order_by(Meaning.lexeme_id, Meaning.sense_order, Meaning.id)
            .options(selectinload(Meaning.translations))
        )
        grouped: dict[int, list[Meaning]] = {}
        for meaning in meanings:
            grouped.setdefault(meaning.lexeme_id, []).append(meaning)
        return grouped

    async def find_lexeme(self, language_id: int, normalized_text: str) -> Lexeme | None:
        return await self._session.scalar(
            select(Lexeme).where(
                Lexeme.language_id == language_id, Lexeme.normalized_text == normalized_text
            )
        )

    async def has_meaning(self, lexeme_id: int) -> bool:
        found = await self._session.scalar(
            select(Meaning.id).where(Meaning.lexeme_id == lexeme_id).limit(1)
        )
        return found is not None

    async def delete_except(self, lexeme_ids: Collection[int]) -> int:
        removed = await self._session.scalars(
            delete(PhrasalVerb)
            .where(PhrasalVerb.lexeme_id.not_in(lexeme_ids))
            .returning(PhrasalVerb.id)
        )
        return len(removed.all())

    async def upsert(
        self, lexeme_id: int, base_verb: str, particle: str, frequency_rank: int
    ) -> None:
        values = {"base_verb": base_verb, "particle": particle, "frequency_rank": frequency_rank}
        statement = insert(PhrasalVerb).values(lexeme_id=lexeme_id, **values)
        await self._session.execute(
            statement.on_conflict_do_update(index_elements=[PhrasalVerb.lexeme_id], set_=values)
        )
