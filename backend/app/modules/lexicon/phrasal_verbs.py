from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.lexicon.meaning_views import to_meaning_response
from app.modules.lexicon.models import Lexeme, Meaning, PhrasalVerb
from app.modules.lexicon.phrasal_repository import PhrasalVerbRepository
from app.modules.lexicon.schemas import MeaningResponse

MAIN_MEANINGS_PER_EXPRESSION = 3


@dataclass(frozen=True, slots=True)
class PhrasalVerbView:
    id: int
    lexeme_id: int
    expression: str
    particle: str
    frequency_rank: int
    ipa: str | None
    audio_url: str | None
    forms: tuple[str, ...]
    meanings: tuple[MeaningResponse, ...]


class PhrasalVerbCatalog:
    def __init__(self, repository: PhrasalVerbRepository) -> None:
        self._repository = repository

    async def all_verbs(self) -> list[PhrasalVerbView]:
        rows = await self._repository.list_with_lexemes()
        meanings = await self._repository.main_meanings(
            [lexeme.id for _, lexeme in rows], MAIN_MEANINGS_PER_EXPRESSION
        )
        forms = await self._repository.forms([lexeme.id for _, lexeme in rows])
        return [
            to_view(verb, lexeme, meanings.get(lexeme.id, []), forms.get(lexeme.id, []))
            for verb, lexeme in rows
        ]


def to_view(
    verb: PhrasalVerb, lexeme: Lexeme, meanings: list[Meaning], forms: list[str]
) -> PhrasalVerbView:
    return PhrasalVerbView(
        id=verb.id,
        lexeme_id=lexeme.id,
        expression=lexeme.text,
        particle=verb.particle,
        frequency_rank=verb.frequency_rank,
        ipa=lexeme.ipa,
        audio_url=lexeme.audio_url,
        forms=tuple(forms),
        meanings=tuple(to_meaning_response(meaning) for meaning in meanings),
    )


def build_phrasal_verb_catalog(session: AsyncSession) -> PhrasalVerbCatalog:
    return PhrasalVerbCatalog(PhrasalVerbRepository(session))
