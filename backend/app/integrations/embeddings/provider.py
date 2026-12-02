from collections.abc import Sequence
from typing import Protocol

EMBEDDING_DIMENSIONS = 512
EMBEDDING_BATCH_SIZE = 64


class EmbeddingError(Exception):
    pass


class EmbeddingUnavailableError(EmbeddingError):
    pass


class EmbeddingProviderError(EmbeddingError):
    pass


class EmbeddingProvider(Protocol):
    async def embed(self, texts: Sequence[str]) -> list[list[float]]: ...
