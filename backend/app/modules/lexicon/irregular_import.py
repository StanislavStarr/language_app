import json
from dataclasses import dataclass, field
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator
from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.nlp.normalization import normalize_text
from app.modules.languages.service import LanguageService
from app.modules.lexicon.form_pattern import form_pattern
from app.modules.lexicon.irregular_repository import IrregularVerbRepository
from app.modules.lexicon.models import Lexeme

VARIANT_SEPARATOR = "/"


def variants(value: str) -> list[str]:
    return [normalize_text(part) for part in value.split(VARIANT_SEPARATOR) if part.strip()]


class IrregularVerbEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    base: str = Field(min_length=1)
    past_simple: str = Field(min_length=1)
    past_participle: str = Field(min_length=1)
    translation: str = Field(min_length=1)

    @field_validator("base", "past_simple", "past_participle", "translation")
    @classmethod
    def not_blank(cls, value: str) -> str:
        if not value.strip():
            message = "must not be blank"
            raise ValueError(message)
        return value.strip()


class IrregularVerbDataError(Exception):
    pass


def read_entries(path: Path) -> list[IrregularVerbEntry]:
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        entries = [IrregularVerbEntry.model_validate(item) for item in raw]
    except (OSError, ValueError, TypeError, ValidationError) as error:
        message = f"cannot read irregular verbs from {path}: {error}"
        raise IrregularVerbDataError(message) from error
    bases = [normalize_text(entry.base) for entry in entries]
    if len(set(bases)) != len(bases):
        message = "irregular verbs contain duplicate base forms"
        raise IrregularVerbDataError(message)
    return entries


@dataclass(frozen=True, slots=True)
class FormMismatch:
    base: str
    forms: tuple[str, ...]


@dataclass(slots=True)
class ImportReport:
    imported: int = 0
    dry_run: bool = False
    missing_base: list[str] = field(default_factory=list)
    mismatches: list[FormMismatch] = field(default_factory=list)


class IrregularVerbImporter:
    def __init__(self, session: AsyncSession, languages: LanguageService) -> None:
        self._session = session
        self._languages = languages
        self._repository = IrregularVerbRepository(session)

    async def import_entries(
        self, entries: list[IrregularVerbEntry], *, dry_run: bool = False
    ) -> ImportReport:
        language = await self._languages.get_language_by_code("en")
        report = ImportReport(dry_run=dry_run)
        for entry in entries:
            base = await self._repository.find_lexeme(language.id, normalize_text(entry.base))
            if base is None:
                report.missing_base.append(entry.base)
                continue
            report.mismatches.extend(await self._mismatch(base, entry))
            if not dry_run:
                await self._store(language.id, base, entry)
            report.imported += 1
        if not dry_run:
            await self._session.commit()
        return report

    async def _mismatch(self, base: Lexeme, entry: IrregularVerbEntry) -> list[FormMismatch]:
        known = await self._repository.known_forms(base)
        wanted = [*variants(entry.past_simple), *variants(entry.past_participle)]
        unknown = tuple(form for form in wanted if form not in known)
        return [FormMismatch(entry.base, unknown)] if unknown else []

    async def _store(self, language_id: int, base: Lexeme, entry: IrregularVerbEntry) -> None:
        await self._repository.upsert(
            base.id,
            {
                "past_simple": entry.past_simple,
                "past_participle": entry.past_participle,
                "form_pattern": form_pattern(entry.base, entry.past_simple, entry.past_participle),
                "past_simple_audio_url": await self._audio(language_id, entry.past_simple),
                "past_participle_audio_url": await self._audio(language_id, entry.past_participle),
                "translation": entry.translation,
            },
        )

    async def _audio(self, language_id: int, value: str) -> str | None:
        return await self._repository.audio_url(language_id, variants(value)[0])
