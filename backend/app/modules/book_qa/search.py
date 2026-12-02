from collections.abc import Sequence

from app.core.config import Settings
from app.modules.book_qa.repository import ChunkRepository
from app.modules.book_qa.search_types import ChunkHit, SearchParams, SearchScope


def params_from_settings(settings: Settings) -> SearchParams:
    return SearchParams(
        vector_candidates=settings.rag_vector_candidates,
        fts_candidates=settings.rag_fts_candidates,
        rrf_k=settings.rag_rrf_k,
        top_k=settings.rag_top_k,
    )


def reciprocal_rank_fusion(rankings: Sequence[Sequence[int]], k: int, limit: int) -> list[int]:
    scores: dict[int, float] = {}
    for ranking in rankings:
        for rank, chunk_id in enumerate(ranking, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + 1 / (k + rank)
    ordered = sorted(scores, key=lambda chunk_id: (-scores[chunk_id], chunk_id))
    return ordered[:limit]


class ChunkSearch:
    def __init__(self, repository: ChunkRepository, params: SearchParams) -> None:
        self._repository = repository
        self._params = params

    async def search(
        self,
        scopes: Sequence[SearchScope],
        query_embedding: Sequence[float],
        query_text: str,
    ) -> list[ChunkHit]:
        if not scopes:
            return []
        by_vector = await self._repository.vector_ids(
            scopes, query_embedding, self._params.vector_candidates
        )
        by_text = await self._repository.text_ids(scopes, query_text, self._params.fts_candidates)
        best = reciprocal_rank_fusion([by_vector, by_text], self._params.rrf_k, self._params.top_k)
        if not best:
            return []
        hits = await self._repository.hits(best)
        return [hits[chunk_id] for chunk_id in best if chunk_id in hits]
