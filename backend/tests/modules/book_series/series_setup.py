from uuid import UUID

from httpx import AsyncClient, Response

SERIES_URL = "/api/v1/book-series"


async def write_series(
    client: AsyncClient,
    headers: dict[str, str],
    title: str,
    book_ids: list[UUID],
    series_id: str | None = None,
) -> Response:
    body = {"title": title, "book_ids": [str(book_id) for book_id in book_ids]}
    if series_id is None:
        return await client.post(SERIES_URL, json=body, headers=headers)
    return await client.put(f"{SERIES_URL}/{series_id}", json=body, headers=headers)
