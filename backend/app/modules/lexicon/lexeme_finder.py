from collections.abc import Sequence

from app.modules.lexicon.lookup_target import LookupTarget
from app.modules.lexicon.models import Lexeme
from app.modules.lexicon.repository import LexemeMatch, LexemeRepository


class LexemeFinder:
    def __init__(self, repository: LexemeRepository) -> None:
        self._repository = repository

    async def find(self, language_id: int, target: LookupTarget) -> Lexeme | None:
        matches = await self._repository.find_by_candidates(language_id, target.candidates)
        if not matches:
            return None
        best = [match for match in matches if match.candidate == matches[0].candidate]
        group = list({match.lexeme.id: match for match in best}.values())
        if len(group) > 1 and target.part_of_speech is not None:
            return await self._prefer_part_of_speech(group, target)
        return group[0].lexeme

    async def _prefer_part_of_speech(
        self, group: Sequence[LexemeMatch], target: LookupTarget
    ) -> Lexeme:
        parts = await self._repository.parts_of_speech([match.lexeme.id for match in group])
        for match in group:
            if target.part_of_speech in parts[match.lexeme.id]:
                return match.lexeme
        return group[0].lexeme
