import httpx
import pytest
from app.modules.books.constants import MAX_BOOK_FILE_BYTES
from scripts.seed_demo_books import GUTENBERG_IDS, MIRRORS, DownloadError, download_epub

from tests.modules.books.parsers.book_builders import build_epub, english_paragraphs

EPUB = build_epub([("CHAPTER I", english_paragraphs(3))])


def client_with(handler: httpx.MockTransport) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=handler)


async def test_the_first_mirror_that_returns_an_epub_wins() -> None:
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(str(request.url))
        return httpx.Response(200, content=EPUB)

    async with client_with(httpx.MockTransport(handler)) as client:
        content = await download_epub(client, 11)

    assert content == EPUB
    assert seen == [MIRRORS[0].format(id=11)]


async def test_a_maintenance_page_or_an_error_falls_through_to_the_next_mirror() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if "www.gutenberg.org" in str(request.url):
            return httpx.Response(200, text="<html>Temporarily Down for Maintenance</html>")
        return httpx.Response(200, content=EPUB)

    async with client_with(httpx.MockTransport(handler)) as client:
        assert await download_epub(client, 46) == EPUB


async def test_a_network_failure_on_one_mirror_is_survived() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if "www.gutenberg.org" in str(request.url):
            raise httpx.ConnectError("down")
        return httpx.Response(200, content=EPUB)

    async with client_with(httpx.MockTransport(handler)) as client:
        assert await download_epub(client, 55) == EPUB


async def test_no_working_mirror_is_reported() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(503, text="no")

    async with client_with(httpx.MockTransport(handler)) as client:
        with pytest.raises(DownloadError, match="1342"):
            await download_epub(client, 1342)


def test_the_demo_library_has_three_to_five_distinct_books() -> None:
    assert 3 <= len(GUTENBERG_IDS) <= 5
    assert len(set(GUTENBERG_IDS)) == len(GUTENBERG_IDS)


async def test_an_oversized_download_is_refused() -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=EPUB + b"0" * (MAX_BOOK_FILE_BYTES + 1))

    async with client_with(httpx.MockTransport(handler)) as client:
        with pytest.raises(DownloadError):
            await download_epub(client, 11)
