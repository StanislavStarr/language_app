from collections.abc import Collection

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.lexicon.models import Lexeme, Meaning, PhrasalVerb


class PhrasalVerbRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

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
