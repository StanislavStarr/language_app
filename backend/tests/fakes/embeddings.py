import hashlib
from collections.abc import Sequence

from app.integrations.embeddings.provider import EMBEDDING_DIMENSIONS, EmbeddingUnavailableError


class FakeEmbeddingProvider:
    def __init__(self) -> None:
        self.calls: list[list[str]] = []

    async def embed(self, texts: Sequence[str]) -> list[list[float]]:
        self.calls.append(list(texts))
        return [fake_vector(text) for text in texts]


class UnavailableEmbeddings:
    async def embed(self, _texts: Sequence[str]) -> list[list[float]]:
        raise EmbeddingUnavailableError


def fake_vector(text: str) -> list[float]:
    digest = hashlib.sha256(text.encode()).digest()
    return [digest[index % len(digest)] / 255 + 0.01 for index in range(EMBEDDING_DIMENSIONS)]
