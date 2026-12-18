import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Self

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator
from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.nlp.normalization import normalize_text
from app.modules.languages.service import LanguageService
from app.modules.lexicon.phrasal_repository import PhrasalVerbRepository

PARTICLES = frozenset(
    {
        "up",
        "out",
        "off",
        "on",
        "in",
        "over",
        "away",
        "back",
        "around",
        "through",
        "along",
        "down",
        "for",
        "after",
        "with",
        "to",
        "of",
        "at",
        "into",
        "about",
        "forward",
        "across",
        "ahead",
        "apart",
        "aside",
        "by",
        "from",
        "behind",
        "round",
        "together",
        "without",
        "forth",
        "onto",
    }
)


class PhrasalVerbEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expression: str = Field(min_length=1)
    base_verb: str = Field(min_length=1)
    particle: str = Field(min_length=1)
    frequency_rank: int = Field(gt=0)

    @field_validator("expression", "base_verb", "particle")
    @classmethod
    def normalized(cls, value: str) -> str:
        cleaned = normalize_text(value)
        if not cleaned:
            message = "must not be blank"
            raise ValueError(message)
        return cleaned

    @model_validator(mode="after")
    def consistent(self) -> Self:
        base, *rest = self.expression.split()
        first_particle = next((word for word in rest if word in PARTICLES), None)
        if base != self.base_verb or first_particle != self.particle:
            message = "expression must start with the base verb and name its first particle"
            raise ValueError(message)
        return self


class PhrasalVerbDataError(Exception):
    pass


def read_entries(path: Path) -> list[PhrasalVerbEntry]:
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        entries = [PhrasalVerbEntry.model_validate(item) for item in raw]
    except (OSError, ValueError, TypeError, ValidationError) as error:
        message = f"cannot read phrasal verbs from {path}: {error}"
        raise PhrasalVerbDataError(message) from error
    expressions = [entry.expression for entry in entries]
    ranks = [entry.frequency_rank for entry in entries]
    if len(set(expressions)) != len(expressions) or len(set(ranks)) != len(ranks):
        message = "phrasal verbs contain a duplicate expression or frequency rank"
        raise PhrasalVerbDataError(message)
    return entries


@dataclass(slots=True)
class ImportReport:
    imported: int = 0
    removed: int = 0
    dry_run: bool = False
    missing_lexeme: list[str] = field(default_factory=list)
    without_meaning: list[str] = field(default_factory=list)


class PhrasalVerbImporter:
    def __init__(self, session: AsyncSession, languages: LanguageService) -> None:
        self._session = session
        self._languages = languages
        self._repository = PhrasalVerbRepository(session)

    async def import_entries(
        self, entries: list[PhrasalVerbEntry], *, dry_run: bool = False
    ) -> ImportReport:
        language = await self._languages.get_language_by_code("en")
        report = ImportReport(dry_run=dry_run)
        listed: set[int] = set()
        for entry in entries:
            lexeme = await self._repository.find_lexeme(language.id, entry.expression)
            if lexeme is None:
                report.missing_lexeme.append(entry.expression)
                continue
            if not await self._repository.has_meaning(lexeme.id):
                report.without_meaning.append(entry.expression)
                continue
            listed.add(lexeme.id)
            if not dry_run:
                await self._repository.upsert(
                    lexeme.id, entry.base_verb, entry.particle, entry.frequency_rank
                )
            report.imported += 1
        if not dry_run:
            report.removed = await self._repository.delete_except(listed)
            await self._session.commit()
        return report
