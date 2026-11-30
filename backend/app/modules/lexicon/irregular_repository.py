from collections.abc import Mapping, Sequence

from sqlalchemy import Select, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.lexicon.models import IrregularVerb, Lexeme, LexemeForm


class IrregularVerbRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_with_lexemes(self) -> list[tuple[IrregularVerb, Lexeme]]:
        rows = await self._session.execute(self._query().order_by(Lexeme.normalized_text))
        return [(verb, lexeme) for verb, lexeme in rows.all()]

    async def with_lexemes(self, verb_ids: Sequence[int]) -> list[tuple[IrregularVerb, Lexeme]]:
        rows = await self._session.execute(self._query().where(IrregularVerb.id.in_(verb_ids)))
        return [(verb, lexeme) for verb, lexeme in rows.all()]

    async def all_ids(self) -> list[int]:
        return list(
            await self._session.scalars(select(IrregularVerb.id).order_by(IrregularVerb.id))
        )

    async def find_lexeme(self, language_id: int, normalized_text: str) -> Lexeme | None:
        return await self._session.scalar(
            select(Lexeme).where(
                Lexeme.language_id == language_id, Lexeme.normalized_text == normalized_text
            )
        )

    async def known_forms(self, lexeme: Lexeme) -> set[str]:
        forms = await self._session.scalars(
            select(LexemeForm.form_normalized).where(LexemeForm.lexeme_id == lexeme.id)
        )
        return {lexeme.normalized_text, *forms}

    async def audio_url(self, language_id: int, normalized_text: str) -> str | None:
        return await self._session.scalar(
            select(Lexeme.audio_url).where(
                Lexeme.language_id == language_id, Lexeme.normalized_text == normalized_text
            )
        )

    async def upsert(self, base_lexeme_id: int, values: Mapping[str, str | None]) -> None:
        statement = insert(IrregularVerb).values(base_lexeme_id=base_lexeme_id, **values)
        await self._session.execute(
            statement.on_conflict_do_update(
                index_elements=[IrregularVerb.base_lexeme_id], set_=dict(values)
            )
        )

    def _query(self) -> Select[IrregularVerb, Lexeme]:
        return select(IrregularVerb, Lexeme).join(Lexeme, Lexeme.id == IrregularVerb.base_lexeme_id)
