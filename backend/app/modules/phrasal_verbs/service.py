from typing import Protocol

from app.modules.lexicon.phrasal_verbs import PhrasalVerbView
from app.modules.phrasal_verbs.schemas import PhrasalVerbResponse


class PhrasalVerbSource(Protocol):
    async def all_verbs(self) -> list[PhrasalVerbView]: ...


def to_response(verb: PhrasalVerbView) -> PhrasalVerbResponse:
    return PhrasalVerbResponse(
        id=verb.id,
        lexeme_id=verb.lexeme_id,
        expression=verb.expression,
        particle=verb.particle,
        frequency_rank=verb.frequency_rank,
        ipa=verb.ipa,
        audio_url=verb.audio_url,
        forms=list(verb.forms),
        meanings=list(verb.meanings),
    )


class PhrasalVerbService:
    def __init__(self, source: PhrasalVerbSource) -> None:
        self._source = source

    async def list_verbs(self) -> list[PhrasalVerbResponse]:
        return [to_response(verb) for verb in await self._source.all_verbs()]
