from collections.abc import Mapping, Sequence
from uuid import UUID, uuid4

from app.modules.events.recorder import EventRecorder
from app.modules.languages.repository import LanguageRepository
from app.modules.languages.service import LanguageService
from app.modules.lexicon.enums import (
    LexemeType,
    LexiconSource,
    PartOfSpeech,
    TranslationSource,
)
from app.modules.lexicon.models import Lexeme, LexemeForm, Meaning, PhrasalVerb, Translation
from app.modules.users.enums import UserPlan
from app.modules.users.models import User
from app.modules.users.repository import UserRepository
from app.modules.users.service import UserService
from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from tests.fakes.email import OUTBOX

VALID_PASSWORD = "Valid-Pass-1"  # noqa: S105


def unique_email() -> str:
    return f"user-{uuid4().hex[:12]}@example.com"


async def register_user(
    client: AsyncClient, email: str | None = None, password: str = VALID_PASSWORD
) -> str:
    address = email or unique_email()
    response = await client.post(
        "/api/v1/auth/register", json={"email": address, "password": password}
    )
    assert response.status_code == 201
    registered: str = response.json()["email"]
    return registered


async def sign_in(
    client: AsyncClient, email: str, password: str = VALID_PASSWORD
) -> dict[str, str]:
    response = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    tokens: dict[str, str] = response.json()
    return tokens


async def verify_email(client: AsyncClient, email: str) -> dict[str, str]:
    response = await client.post(
        "/api/v1/auth/verify-email", json={"email": email, "code": OUTBOX.last_code(email)}
    )
    assert response.status_code == 200
    tokens: dict[str, str] = response.json()
    return tokens


async def register_verified_user(
    client: AsyncClient, email: str | None = None, password: str = VALID_PASSWORD
) -> str:
    address = await register_user(client, email, password)
    await verify_email(client, address)
    return address


async def sign_in_new_user(client: AsyncClient) -> str:
    tokens = await verify_email(client, await register_user(client))
    return tokens["access_token"]


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def create_user(session: AsyncSession) -> User:
    languages = LanguageService(LanguageRepository(session))
    return await UserService(
        session, UserRepository(session), languages, EventRecorder(session)
    ).add_new_user()


async def create_lexeme(
    session: AsyncSession,
    text: str,
    *,
    frequency_rank: int | None = None,
    forms: Sequence[str] = (),
    lexeme_type: LexemeType = LexemeType.WORD,
) -> Lexeme:
    language = await LanguageRepository(session).find_by_code("en")
    assert language is not None
    lexeme = Lexeme(
        language_id=language.id,
        text=text,
        normalized_text=text.lower(),
        type=lexeme_type,
        frequency_rank=frequency_rank,
        source=LexiconSource.WIKTIONARY,
    )
    session.add(lexeme)
    await session.flush()
    session.add_all(LexemeForm(lexeme_id=lexeme.id, form_normalized=form) for form in forms)
    await session.flush()
    return lexeme


async def create_phrasal_verb(
    session: AsyncSession, expression: str, *, rank: int = 1, forms: Sequence[str] = ()
) -> Lexeme:
    lexeme = await create_lexeme(session, expression, forms=forms, lexeme_type=LexemeType.PHRASE)
    await create_meaning(session, lexeme, "To do it.", 1, translations={"ru": ["делать"]})
    base, *rest = expression.split()
    session.add(
        PhrasalVerb(lexeme_id=lexeme.id, base_verb=base, particle=rest[0], frequency_rank=rank)
    )
    await session.flush()
    return lexeme


async def create_meaning(
    session: AsyncSession,
    lexeme: Lexeme,
    gloss: str,
    sense_order: int,
    *,
    translations: Mapping[str, Sequence[str]] | None = None,
) -> Meaning:
    meaning = Meaning(
        lexeme_id=lexeme.id,
        part_of_speech=PartOfSpeech.NOUN,
        gloss=gloss,
        sense_order=sense_order,
        source=LexiconSource.WIKTIONARY,
    )
    session.add(meaning)
    await session.flush()
    for language_code, texts in (translations or {}).items():
        language = await LanguageRepository(session).find_by_code(language_code)
        assert language is not None
        session.add_all(
            Translation(
                meaning_id=meaning.id,
                language_id=language.id,
                text=text,
                source=TranslationSource.WIKTIONARY,
            )
            for text in texts
        )
    await session.flush()
    return meaning


async def make_premium(session: AsyncSession, user_id: UUID) -> None:
    await session.execute(update(User).where(User.id == user_id).values(plan=UserPlan.PREMIUM))
    await session.flush()


async def user_id_of(client: AsyncClient, headers: dict[str, str]) -> UUID:
    return UUID((await client.get("/api/v1/users/me", headers=headers)).json()["id"])


async def sign_in_new_premium_user(client: AsyncClient, session: AsyncSession) -> str:
    token = await sign_in_new_user(client)
    await make_premium(session, await user_id_of(client, bearer(token)))
    return token
