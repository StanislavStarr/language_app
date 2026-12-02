import time
from collections.abc import Sequence

import openai
import structlog
from openai import AsyncOpenAI

from app.core.config import Settings
from app.integrations.embeddings.provider import (
    EMBEDDING_BATCH_SIZE,
    EMBEDDING_DIMENSIONS,
    EmbeddingProviderError,
    EmbeddingUnavailableError,
)

REQUEST_TIMEOUT_SECONDS = 30.0
MAX_RETRIES = 2

logger = structlog.get_logger()


class OpenAIEmbeddingProvider:
    def __init__(self, client: AsyncOpenAI, model: str) -> None:
        self._client = client
        self._model = model

    @classmethod
    def from_settings(cls, settings: Settings) -> "OpenAIEmbeddingProvider":
        if settings.openai_api_key is None:
            message = "OPENAI_API_KEY must be set"
            raise EmbeddingProviderError(message)
        client = AsyncOpenAI(
            api_key=settings.openai_api_key.get_secret_value(),
            timeout=REQUEST_TIMEOUT_SECONDS,
            max_retries=MAX_RETRIES,
        )
        return cls(client, settings.openai_embedding_model)

    async def embed(self, texts: Sequence[str]) -> list[list[float]]:
        vectors: list[list[float]] = []
        for start in range(0, len(texts), EMBEDDING_BATCH_SIZE):
            vectors.extend(await self._embed_batch(texts[start : start + EMBEDDING_BATCH_SIZE]))
        return vectors

    async def _embed_batch(self, batch: Sequence[str]) -> list[list[float]]:
        started = time.monotonic()
        tokens = 0
        outcome = "error"
        try:
            response = await self._client.embeddings.create(
                model=self._model,
                input=list(batch),
                dimensions=EMBEDDING_DIMENSIONS,
                encoding_format="float",
            )
            tokens = response.usage.total_tokens
            ordered = sorted(response.data, key=lambda item: item.index)
            vectors = [item.embedding for item in ordered]
            if len(vectors) != len(batch) or any(
                len(vector) != EMBEDDING_DIMENSIONS for vector in vectors
            ):
                message = "the embedding response does not match the request"
                raise EmbeddingProviderError(message)
            outcome = "ok"
        except (
            openai.APIConnectionError,
            openai.RateLimitError,
            openai.InternalServerError,
        ) as error:
            outcome = "unavailable"
            message = "the embedding provider is unavailable"
            raise EmbeddingUnavailableError(message) from error
        except openai.OpenAIError as error:
            outcome = "provider_error"
            message = "the embedding provider rejected the request"
            raise EmbeddingProviderError(message) from error
        finally:
            logger.info(
                "embedding_call",
                model=self._model,
                inputs=len(batch),
                tokens=tokens,
                outcome=outcome,
                latency_ms=round((time.monotonic() - started) * 1000),
            )
        return vectors
