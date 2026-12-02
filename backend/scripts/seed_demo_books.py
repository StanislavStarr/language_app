import asyncio
import sys

import httpx
from app.core.config import get_settings
from app.core.database import create_engine, create_session_factory
from app.core.models import load_all_models
from app.integrations.embeddings.factory import build_embedding_provider
from app.integrations.nlp.spacy_analyzer import SpacyTextAnalyzer
from app.modules.books.book_file import is_epub
from app.modules.books.constants import MAX_BOOK_FILE_BYTES
from app.modules.books.demo_seed import DemoBookSeeder, SeedResult

GUTENBERG_IDS = (11, 46, 55, 1342)
MIRRORS = (
    "https://www.gutenberg.org/cache/epub/{id}/pg{id}.epub",
    "https://gutenberg.pglaf.org/cache/epub/{id}/pg{id}.epub",
)
USER_AGENT = "english-reader-seed/0.1"
DOWNLOAD_TIMEOUT_SECONDS = 60.0


class DownloadError(Exception):
    pass


async def download_epub(client: httpx.AsyncClient, gutenberg_id: int) -> bytes:
    for template in MIRRORS:
        try:
            response = await client.get(template.format(id=gutenberg_id), follow_redirects=True)
        except httpx.HTTPError:
            continue
        if (
            response.status_code == httpx.codes.OK
            and len(response.content) <= MAX_BOOK_FILE_BYTES
            and is_epub(response.content)
        ):
            return response.content
    message = f"could not download book {gutenberg_id} from any mirror"
    raise DownloadError(message)


async def download_all(client: httpx.AsyncClient, ids: tuple[int, ...]) -> list[bytes]:
    return [await download_epub(client, gutenberg_id) for gutenberg_id in ids]


def report(result: SeedResult) -> str:
    return (
        f"created: {result.created}\nskipped (already present): {result.skipped}\n"
        f"failed: {result.failed}\n"
    )


async def run() -> SeedResult:
    load_all_models()
    settings = get_settings()
    engine = create_engine(settings.database_url)
    try:
        async with httpx.AsyncClient(
            headers={"User-Agent": USER_AGENT}, timeout=DOWNLOAD_TIMEOUT_SECONDS
        ) as client:
            epubs = await download_all(client, GUTENBERG_IDS)
        async with create_session_factory(engine)() as session:
            return await DemoBookSeeder(
                session, SpacyTextAnalyzer(), build_embedding_provider(settings)
            ).seed(epubs)
    finally:
        await engine.dispose()


def main() -> None:
    try:
        result = asyncio.run(run())
    except DownloadError as error:
        sys.stderr.write(f"{error}\n")
        raise SystemExit(2) from error
    sys.stdout.write(report(result))
    raise SystemExit(1 if result.failed else 0)


if __name__ == "__main__":
    main()
