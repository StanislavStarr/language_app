from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

from app.modules.languages.enums import CefrLevel
from app.modules.lexicon.enums import MeaningContentStatus
from app.modules.lexicon.models import MeaningContent
from app.modules.vocabulary.enums import EnrichmentStatus, SourceType
from app.modules.vocabulary.models import UserVocabularyItem
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_lexeme, create_meaning
from tests.modules.vocabulary.vocabulary_api import new_headers

STUDY_URL = "/api/v1/study-sessions"


async def signed_in_user(client: AsyncClient) -> tuple[dict[str, str], UUID]:
    headers = await new_headers(client)
    me = (await client.get("/api/v1/users/me", headers=headers)).json()
    return headers, UUID(me["id"])


@dataclass(frozen=True, slots=True)
class ItemSpec:
    definition: str | None = "A definition."
    example: str | None = None
    forms: Sequence[str] = ()
    translations: Sequence[str] = ("слово",)
    status: EnrichmentStatus = EnrichmentStatus.READY
    source_type: SourceType = SourceType.MANUAL
    source_context: str | None = None
    study_count: int = 0


async def ready_item(
    session: AsyncSession, user_id: UUID, word: str, spec: ItemSpec = ItemSpec()
) -> UserVocabularyItem:
    lexeme = await create_lexeme(session, word, forms=spec.forms)
    meaning = await create_meaning(
        session, lexeme, f"{word} gloss", 1, translations={"ru": spec.translations}
    )
    content = MeaningContent(
        meaning_id=meaning.id,
        cefr_level=CefrLevel.A2,
        definition=spec.definition,
        example=spec.example,
        status=MeaningContentStatus.READY,
        provider="test",
        model="test",
        prompt_version="meaning_content-test",
        generated_at=datetime.now(UTC),
    )
    session.add(content)
    await session.flush()
    item = UserVocabularyItem(
        user_id=user_id,
        meaning_id=meaning.id,
        source_type=spec.source_type,
        source_context=spec.source_context,
        meaning_content_id=content.id,
        enrichment_status=spec.status,
        study_count=spec.study_count,
    )
    session.add(item)
    await session.flush()
    return item
