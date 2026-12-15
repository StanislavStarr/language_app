from collections.abc import Sequence
from typing import Protocol

from app.modules.irregular_verbs.schemas import IrregularVerbResponse
from app.modules.lexicon.irregular_verbs import IrregularVerbView


class VerbSource(Protocol):
    async def all_verbs(self) -> list[IrregularVerbView]: ...

    async def verbs_by_ids(self, verb_ids: Sequence[int]) -> list[IrregularVerbView]: ...

    async def all_ids(self) -> list[int]: ...


def to_response(verb: IrregularVerbView) -> IrregularVerbResponse:
    return IrregularVerbResponse(
        id=verb.id,
        base=verb.base,
        base_ipa=verb.base_ipa,
        base_audio_url=verb.base_audio_url,
        past_simple=verb.past_simple,
        past_simple_audio_url=verb.past_simple_audio_url,
        past_participle=verb.past_participle,
        past_participle_audio_url=verb.past_participle_audio_url,
        form_pattern=verb.form_pattern,
        translation=verb.translation,
    )


class IrregularVerbService:
    def __init__(self, source: VerbSource) -> None:
        self._source = source

    async def list_verbs(self) -> list[IrregularVerbResponse]:
        return [to_response(verb) for verb in await self._source.all_verbs()]

    async def verbs_by_ids(self, verb_ids: Sequence[int]) -> list[IrregularVerbResponse]:
        return [to_response(verb) for verb in await self._source.verbs_by_ids(verb_ids)]

    async def all_ids(self) -> list[int]:
        return await self._source.all_ids()
