from collections.abc import Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.lexicon.exceptions import MeaningNotFoundError
from app.modules.lexicon.meaning_repository import MeaningDetails, MeaningRepository


class MeaningCatalog:
    def __init__(self, repository: MeaningRepository) -> None:
        self._repository = repository

    async def require_lexeme_text(self, meaning_id: int) -> str:
        found = await self._repository.meaning_with_lexeme(meaning_id)
        if found is None:
            raise MeaningNotFoundError(meaning_id)
        return found[1].text

    async def details(
        self, meaning_ids: Sequence[int], language_id: int, content_ids: Sequence[int]
    ) -> dict[int, MeaningDetails]:
        return await self._repository.details(meaning_ids, language_id, content_ids)

    async def forms_by_meaning(self, meaning_ids: Sequence[int]) -> dict[int, list[str]]:
        return await self._repository.forms_by_meaning(meaning_ids)


def build_meaning_catalog(session: AsyncSession) -> MeaningCatalog:
    return MeaningCatalog(MeaningRepository(session))
