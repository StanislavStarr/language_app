import json
from collections.abc import Callable

import httpx2
import pytest
from app.core.config import Settings
from app.integrations.embeddings.openai_embeddings import (
    MAX_RETRIES,
    REQUEST_TIMEOUT_SECONDS,
    OpenAIEmbeddingProvider,
)
from app.integrations.embeddings.provider import (
    EMBEDDING_BATCH_SIZE,
    EMBEDDING_DIMENSIONS,
    EmbeddingProviderError,
    EmbeddingUnavailableError,
)
from openai import AsyncOpenAI
from pydantic import SecretStr

BASE_URL = "https://openai.test/v1"

type Handler = Callable[[httpx2.Request], httpx2.Response]


def vector(value: float, size: int = EMBEDDING_DIMENSIONS) -> list[float]:
    return [value] * size


def echo(size: int = EMBEDDING_DIMENSIONS) -> Handler:
    def handler(request: httpx2.Request) -> httpx2.Response:
        inputs = json.loads(request.content)["input"]
        data = [
            {"object": "embedding", "index": index, "embedding": vector(float(len(text)), size)}
            for index, text in reversed(list(enumerate(inputs)))
        ]
        return httpx2.Response(
            200,
            json={
                "object": "list",
                "data": data,
                "model": "test-embedding",
                "usage": {"prompt_tokens": 5, "total_tokens": 5},
            },
        )

    return handler


def build_provider(handler: Handler) -> OpenAIEmbeddingProvider:
    http_client = httpx2.AsyncClient(transport=httpx2.MockTransport(handler))
    client = AsyncOpenAI(
        api_key="test-key", base_url=BASE_URL, max_retries=0, http_client=http_client
    )
    return OpenAIEmbeddingProvider(client, "test-embedding")


async def test_vectors_come_back_in_the_order_of_the_texts() -> None:
    vectors = await build_provider(echo()).embed(["a", "bbb", "cc"])

    assert [item[0] for item in vectors] == [1.0, 3.0, 2.0]


async def test_the_request_asks_for_the_configured_model_and_512_dimensions() -> None:
    seen: list[httpx2.Request] = []

    def handler(request: httpx2.Request) -> httpx2.Response:
        seen.append(request)
        return echo()(request)

    await build_provider(handler).embed(["a"])

    body = json.loads(seen[0].content)
    assert (body["model"], body["dimensions"]) == ("test-embedding", EMBEDDING_DIMENSIONS)
    assert seen[0].headers["authorization"] == "Bearer test-key"


async def test_texts_are_sent_in_batches_of_64() -> None:
    sizes: list[int] = []

    def handler(request: httpx2.Request) -> httpx2.Response:
        sizes.append(len(json.loads(request.content)["input"]))
        return echo()(request)

    vectors = await build_provider(handler).embed(["x"] * (EMBEDDING_BATCH_SIZE * 2 + 1))

    assert sizes == [64, 64, 1]
    assert len(vectors) == 129


async def test_nothing_is_requested_for_no_texts() -> None:
    def handler(_request: httpx2.Request) -> httpx2.Response:
        raise AssertionError

    assert await build_provider(handler).embed([]) == []


@pytest.mark.parametrize("status", [429, 500, 503])
async def test_temporary_failures_are_reported_as_unavailable(status: int) -> None:
    def handler(_request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(status, json={"error": {"message": "no"}})

    with pytest.raises(EmbeddingUnavailableError):
        await build_provider(handler).embed(["a"])


async def test_network_failures_are_reported_as_unavailable() -> None:
    def handler(_request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ConnectError("refused")

    with pytest.raises(EmbeddingUnavailableError):
        await build_provider(handler).embed(["a"])


async def test_rejected_requests_are_provider_errors() -> None:
    def handler(_request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(401, json={"error": {"message": "no"}})

    with pytest.raises(EmbeddingProviderError) as raised:
        await build_provider(handler).embed(["a"])

    assert not isinstance(raised.value, EmbeddingUnavailableError)


async def test_vectors_of_the_wrong_size_are_refused() -> None:
    with pytest.raises(EmbeddingProviderError):
        await build_provider(echo(size=3)).embed(["a"])


def test_the_provider_needs_an_api_key() -> None:
    with pytest.raises(EmbeddingProviderError):
        OpenAIEmbeddingProvider.from_settings(Settings(openai_api_key=None, _env_file=None))
    provider = OpenAIEmbeddingProvider.from_settings(
        Settings(openai_api_key=SecretStr("k"), _env_file=None)
    )
    assert isinstance(provider, OpenAIEmbeddingProvider)


def test_the_client_uses_the_documented_timeout_and_retries() -> None:
    provider = OpenAIEmbeddingProvider.from_settings(
        Settings(openai_api_key=SecretStr("k"), _env_file=None)
    )

    client = provider._client
    assert client.timeout == REQUEST_TIMEOUT_SECONDS
    assert client.max_retries == MAX_RETRIES
