from uuid import UUID

from app.integrations.ai.schemas.book_answer import BookAnswerOutput
from app.modules.book_qa.models import BookChunk
from httpx import AsyncClient, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import make_premium, user_id_of
from tests.modules.books.book_samples import new_headers

EARLY = "Alice followed the White Rabbit down the hole."
MIDDLE = "The Queen of Hearts ordered the gardeners about."
LATE = "In the end Alice woke up on the riverbank."


def questions_url(book_id: UUID) -> str:
    return f"/api/v1/books/{book_id}/questions"


def answering(found: bool = True, ids: list[int] | None = None) -> BookAnswerOutput:
    return BookAnswerOutput(
        answer="She followed the Rabbit.", found_in_text=found, cited_chunk_ids=ids or []
    )


async def ask(
    client: AsyncClient,
    headers: dict[str, str],
    book_id: UUID,
    question: str = "Who did Alice follow?",
    language: str = "en_simple",
) -> Response:
    return await client.post(
        questions_url(book_id),
        json={"question": question, "answer_language": language},
        headers=headers,
    )


async def chunk_ids(session: AsyncSession, book_id: UUID) -> dict[str, int]:
    rows = await session.execute(
        select(BookChunk.text, BookChunk.id).where(BookChunk.book_id == book_id)
    )
    return dict(rows.all())


async def new_premium_headers(client: AsyncClient, session: AsyncSession) -> dict[str, str]:
    headers = await new_headers(client)
    user_id = await user_id_of(client, headers)
    await make_premium(session, user_id)
    return headers
