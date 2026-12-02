import structlog

from app.core.config import Settings
from app.integrations.embeddings.openai_embeddings import OpenAIEmbeddingProvider
from app.integrations.embeddings.provider import EmbeddingProvider, EmbeddingProviderError

logger = structlog.get_logger()


def build_embedding_provider(settings: Settings) -> EmbeddingProvider | None:
    try:
        return OpenAIEmbeddingProvider.from_settings(settings)
    except EmbeddingProviderError:
        logger.warning("embeddings_not_configured")
        return None
