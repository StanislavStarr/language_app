from collections.abc import Callable

import pytest
from app.integrations.ai.provider import AnswerBookQuestionRequest
from app.integrations.ai.schemas.book_answer import BookAnswerOutput
from httpx import AsyncClient
from tests.fakes.fake_ai_provider import FakeAIProvider
from tests.modules.book_qa.conftest import Reader
from tests.modules.book_qa.question_setup import questions_url

type InstallProviders = Callable[..., None]


class Styles:
    def __init__(self) -> None:
        self.seen: list[str] = []

    def __call__(self, request: AnswerBookQuestionRequest) -> BookAnswerOutput:
        self.seen.append(request.answer_style)
        return BookAnswerOutput(answer="Answer.", found_in_text=False, cited_chunk_ids=[])


async def post(
    client: AsyncClient, reader: Reader, question: str, language: str | None
) -> dict[str, object]:
    body: dict[str, object] = {"question": question}
    if language is not None:
        body["answer_language"] = language
    response = await client.post(questions_url(reader.book_id), json=body, headers=reader.headers)
    assert response.status_code == 201
    result: dict[str, object] = response.json()
    return result


@pytest.mark.parametrize(
    ("question", "language", "style"),
    [
        ("Кто такой Белый Кролик?", None, "ru"),
        ("Who is the White Rabbit?", None, "en_simple"),
        ("Кто такой Белый Кролик?", "auto", "ru"),
        ("Who is the White Rabbit?", "auto", "en_simple"),
        ("Who is the White Rabbit?", "ru", "ru"),
        ("Кто такой Белый Кролик?", "en_simple", "en_simple"),
    ],
)
async def test_the_answer_language_follows_the_question_unless_it_is_chosen(  # noqa: PLR0913, PLR0917
    client: AsyncClient,
    reader: Reader,
    install_providers: InstallProviders,
    question: str,
    language: str | None,
    style: str,
) -> None:
    styles = Styles()
    install_providers(ai=FakeAIProvider(book_answer=styles))

    stored = await post(client, reader, question, language)

    assert styles.seen == [style]
    assert stored["answer_language"] == style


@pytest.mark.parametrize("profile", ["ru", "en_simple"])
async def test_a_question_without_letters_is_answered_in_the_profile_language(
    client: AsyncClient,
    reader: Reader,
    install_providers: InstallProviders,
    profile: str,
) -> None:
    patched = await client.patch(
        "/api/v1/users/me", json={"answer_language": profile}, headers=reader.headers
    )
    assert patched.status_code == 200
    styles = Styles()
    install_providers(ai=FakeAIProvider(book_answer=styles))

    stored = await post(client, reader, "1865?!", "auto")

    assert styles.seen == [profile]
    assert stored["answer_language"] == profile
