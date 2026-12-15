from collections.abc import Sequence
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.lexicon.enums import FormPattern
from app.modules.lexicon.irregular_repository import IrregularVerbRepository
from app.modules.lexicon.models import IrregularVerb, Lexeme


@dataclass(frozen=True, slots=True)
class IrregularVerbView:
    id: int
    base: str
    base_ipa: str | None
    base_audio_url: str | None
    past_simple: str
    past_simple_audio_url: str | None
    past_participle: str
    past_participle_audio_url: str | None
    form_pattern: FormPattern
    translation: str


class IrregularVerbCatalog:
    def __init__(self, repository: IrregularVerbRepository) -> None:
        self._repository = repository

    async def all_verbs(self) -> list[IrregularVerbView]:
        return [
            to_view(verb, lexeme) for verb, lexeme in await self._repository.list_with_lexemes()
        ]

    async def all_ids(self) -> list[int]:
        return await self._repository.all_ids()

    async def verbs_by_ids(self, verb_ids: Sequence[int]) -> list[IrregularVerbView]:
        if not verb_ids:
            return []
        rows = await self._repository.with_lexemes(verb_ids)
        by_id = {verb.id: to_view(verb, lexeme) for verb, lexeme in rows}
        return [by_id[verb_id] for verb_id in verb_ids if verb_id in by_id]


def to_view(verb: IrregularVerb, lexeme: Lexeme) -> IrregularVerbView:
    return IrregularVerbView(
        id=verb.id,
        base=lexeme.text,
        base_ipa=lexeme.ipa,
        base_audio_url=lexeme.audio_url,
        past_simple=verb.past_simple,
        past_simple_audio_url=verb.past_simple_audio_url,
        past_participle=verb.past_participle,
        past_participle_audio_url=verb.past_participle_audio_url,
        form_pattern=verb.form_pattern,
        translation=verb.translation,
    )


def build_irregular_verb_catalog(session: AsyncSession) -> IrregularVerbCatalog:
    return IrregularVerbCatalog(IrregularVerbRepository(session))
