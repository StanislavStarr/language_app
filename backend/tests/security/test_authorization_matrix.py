from dataclasses import dataclass
from uuid import UUID

import pytest
from app.main import app
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from tests.factories import bearer, make_premium, sign_in_new_user, user_id_of
from tests.fakes.embeddings import FakeEmbeddingProvider
from tests.modules.book_series.series_setup import write_series
from tests.modules.books.bookmark_setup import Reading, start_reading
from tests.modules.books.test_reader import my_id, readable_book
from tests.modules.lexicon.conftest import install_providers  # noqa: F401
from tests.modules.study.study_setup import STUDY_URL, ready_item
from tests.modules.vocabulary.vocabulary_api import COLLECTIONS_URL, create_collection

PUBLIC_OPERATIONS = frozenset(
    {
        ("GET", "/health"),
        ("GET", "/ready"),
        ("POST", "/api/v1/auth/register"),
        ("POST", "/api/v1/auth/login"),
        ("POST", "/api/v1/auth/refresh"),
        ("POST", "/api/v1/auth/logout"),
        ("POST", "/api/v1/auth/verify-email"),
        ("POST", "/api/v1/auth/resend-code"),
        ("POST", "/api/v1/auth/password-reset/request"),
        ("POST", "/api/v1/auth/password-reset/confirm"),
        ("GET", "/api/v1/languages"),
        ("POST", "/api/v1/support/telegram/webhook"),
    }
)


def operations() -> list[tuple[str, str, bool]]:
    found: list[tuple[str, str, bool]] = []
    for path, item in app.openapi()["paths"].items():
        for method, operation in item.items():
            found.append((method.upper(), path, "security" in operation))
    return found


def unfilled_guard(path: str) -> str:
    assert "{" not in path, path
    return path


def filled(path: str) -> str:
    return unfilled_guard(
        path.replace("{lexeme_id}", "1")
        .replace("{chapter_index}", "0")
        .replace("{bookmark_id}", str(UUID(int=1)))
        .replace("{item_id}", str(UUID(int=1)))
        .replace("{book_id}", str(UUID(int=1)))
        .replace("{collection_id}", str(UUID(int=1)))
        .replace("{series_id}", str(UUID(int=1)))
        .replace("{session_id}", str(UUID(int=1)))
    )


@pytest.fixture(autouse=True)
def fake_embeddings(app: FastAPI) -> None:
    app.state.embeddings = FakeEmbeddingProvider()


def test_every_open_operation_is_listed_on_purpose() -> None:
    open_operations = {(method, path) for method, path, secured in operations() if not secured}

    assert open_operations == PUBLIC_OPERATIONS


@pytest.mark.parametrize(
    ("method", "path"),
    [(method, path) for method, path, secured in operations() if secured],
)
async def test_a_protected_operation_refuses_a_request_without_a_token(
    client: AsyncClient, method: str, path: str
) -> None:
    response = await client.request(method, filled(path))

    assert response.status_code == 401


@pytest.mark.parametrize(
    ("method", "path"),
    [(method, path) for method, path, secured in operations() if secured],
)
async def test_a_protected_operation_refuses_a_forged_token(
    client: AsyncClient, method: str, path: str
) -> None:
    response = await client.request(
        method, filled(path), headers={"Authorization": "Bearer not.a.token"}
    )

    assert response.status_code == 401


@dataclass(frozen=True, slots=True)
class Owned:
    reading: Reading
    bookmark_id: str
    collection_id: UUID
    item_id: UUID
    session_id: str
    series_id: str

    @property
    def book_id(self) -> UUID:
        return self.reading.book.id


async def own_everything(client: AsyncClient, session: AsyncSession) -> Owned:
    reading = await start_reading(client, session)
    bookmark_id = (await reading.add(0)).json()["id"]
    user_id = UUID(await my_id(client, reading.headers))
    collection_id = await create_collection(client, reading.headers)
    first = await ready_item(session, user_id, "apple")
    await ready_item(session, user_id, "pear")
    started = await client.post(STUDY_URL, json={"size": 2}, headers=reading.headers)
    other_book = await readable_book(session, str(user_id), chapters=(1,))
    series = await write_series(client, reading.headers, "Mine", [reading.book.id, other_book.id])
    return Owned(
        reading, bookmark_id, collection_id, first.id, started.json()["id"], series.json()["id"]
    )


BOOK = "/api/v1/books/{book}"
CASES: list[tuple[str, str, dict[str, object] | None]] = [
    ("GET", BOOK, None),
    ("DELETE", BOOK, None),
    ("GET", BOOK + "/toc", None),
    ("GET", BOOK + "/chapters/0", None),
    ("PUT", BOOK + "/progress", {"paragraph_position": 0}),
    ("GET", BOOK + "/cover", None),
    ("GET", BOOK + "/bookmarks", None),
    ("PATCH", BOOK + "/bookmarks/{bookmark}", {"comment": "x"}),
    ("DELETE", BOOK + "/bookmarks/{bookmark}", None),
    ("GET", BOOK + "/questions", None),
    ("POST", BOOK + "/questions", {"question": "Who?", "answer_language": "en_simple"}),
    ("GET", "/api/v1/collections/{collection}", None),
    ("PATCH", "/api/v1/collections/{collection}", {"name": "Hacked"}),
    ("DELETE", "/api/v1/collections/{collection}", None),
    ("POST", "/api/v1/collections/{collection}/items", {"vocabulary_item_id": "{item}"}),
    ("DELETE", "/api/v1/collections/{collection}/items/{item}", None),
    ("GET", "/api/v1/vocabulary/{item}", None),
    ("PATCH", "/api/v1/vocabulary/{item}", {"personal_note": "x"}),
    ("DELETE", "/api/v1/vocabulary/{item}", None),
    ("POST", "/api/v1/vocabulary/{item}/enrichment", None),
    ("GET", "/api/v1/study-sessions/{session}", None),
    (
        "PATCH",
        "/api/v1/study-sessions/{session}/progress",
        {"current_stage": "matching", "stage_state": {}},
    ),
    ("POST", "/api/v1/study-sessions/{session}/complete", None),
    ("POST", "/api/v1/study-sessions/{session}/abandon", None),
    ("GET", "/api/v1/book-series/{series}", None),
    ("PUT", "/api/v1/book-series/{series}", {"title": "Hacked", "book_ids": ["{book}"]}),
    ("DELETE", "/api/v1/book-series/{series}", None),
]


def resolve(template: str, owned: Owned) -> str:
    return (
        template.replace("{book}", str(owned.book_id))
        .replace("{bookmark}", owned.bookmark_id)
        .replace("{collection}", str(owned.collection_id))
        .replace("{item}", str(owned.item_id))
        .replace("{session}", owned.session_id)
        .replace("{series}", owned.series_id)
    )


def resolved_body(body: dict[str, object] | None, owned: Owned) -> dict[str, object] | None:
    if body is None:
        return None
    return {key: resolved_value(value, owned) for key, value in body.items()}


def resolved_value(value: object, owned: Owned) -> object:
    if isinstance(value, str):
        return resolve(value, owned)
    if isinstance(value, list):
        return [resolved_value(item, owned) for item in value]
    return value


@pytest.mark.parametrize(("method", "template", "body"), CASES)
async def test_a_stranger_cannot_touch_the_resources_of_another_user(
    client: AsyncClient,
    db_session: AsyncSession,
    method: str,
    template: str,
    body: dict[str, object] | None,
) -> None:
    owned = await own_everything(client, db_session)
    stranger = bearer(await sign_in_new_user(client))
    await make_premium(db_session, await user_id_of(client, stranger))

    response = await client.request(
        method, resolve(template, owned), json=resolved_body(body, owned), headers=stranger
    )

    assert response.status_code == 404, (method, template, response.text)
    owner_view = await client.get(f"/api/v1/books/{owned.book_id}", headers=owned.reading.headers)
    assert owner_view.status_code == 200
    assert (
        await client.get(f"{COLLECTIONS_URL}/{owned.collection_id}", headers=owned.reading.headers)
    ).status_code == 200
    assert (
        await client.get(f"/api/v1/vocabulary/{owned.item_id}", headers=owned.reading.headers)
    ).status_code == 200
    session_view = await client.get(
        f"{STUDY_URL}/{owned.session_id}", headers=owned.reading.headers
    )
    assert session_view.status_code == 200
    assert session_view.json()["status"] == "active"


async def test_a_stranger_cannot_put_the_words_of_another_user_into_their_own_collection(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    owned = await own_everything(client, db_session)
    stranger = bearer(await sign_in_new_user(client))
    own_collection = await create_collection(client, stranger, "Mine")

    response = await client.post(
        f"{COLLECTIONS_URL}/{own_collection}/items",
        json={"vocabulary_item_id": str(owned.item_id)},
        headers=stranger,
    )

    assert response.status_code == 404


async def test_a_stranger_cannot_study_the_words_of_another_user(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    owned = await own_everything(client, db_session)
    stranger = bearer(await sign_in_new_user(client))

    response = await client.post(
        STUDY_URL,
        json={"mode": "manual", "item_ids": [str(owned.item_id)], "size": 2},
        headers=stranger,
    )

    assert response.status_code == 422
    assert (await client.get(f"{STUDY_URL}/active", headers=stranger)).status_code == 404
    assert (
        await client.get(f"{STUDY_URL}/active", headers=owned.reading.headers)
    ).status_code == 200


async def test_a_stranger_cannot_put_the_books_of_another_user_into_their_series(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    owned = await own_everything(client, db_session)
    stranger = bearer(await sign_in_new_user(client))

    response = await write_series(client, stranger, "Stolen", [owned.book_id])

    assert response.status_code == 404
