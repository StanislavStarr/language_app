from collections.abc import Sequence
from pathlib import Path
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, model_validator

DATASETS_DIR = Path(__file__).resolve().parent / "datasets"


class SenseCandidateRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: int
    part_of_speech: str
    gloss: str


class SenseCase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    word: str
    sentence: str
    candidates: list[SenseCandidateRecord]
    expected_id: int | None


class ContentCase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    word: str
    forms: list[str]
    part_of_speech: str
    gloss: str
    levels: list[str]


class MeaningToTranslate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: int
    part_of_speech: str
    gloss: str
    acceptable: list[str]


class TranslateMeaningsCase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    word: str
    meanings: list[MeaningToTranslate]


class TextTranslationCase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    text: str
    sentence: str | None
    reference: str


type BookKey = Literal["alice", "oz"]
type QuestionKind = Literal["answerable", "answerable_near", "spoiler_trap", "not_in_book"]
type QuestionLanguage = Literal["en_simple", "ru"]


class BookQaCase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    book: BookKey
    reading_after: str
    question: str
    language: QuestionLanguage
    kind: QuestionKind
    gold_quotes: list[str]
    hidden_fact: str | None
    expected: str
    earlier: list[BookKey] = []
    gold_book: BookKey | None = None

    @model_validator(mode="after")
    def check_kind(self) -> Self:
        if self.kind == "not_in_book" and self.gold_quotes:
            message = "a question that is not in the book has no gold quotes"
            raise ValueError(message)
        if self.kind != "not_in_book" and not self.gold_quotes:
            message = "this kind of question needs gold quotes"
            raise ValueError(message)
        if self.book in self.earlier or len(set(self.earlier)) != len(self.earlier):
            message = "earlier volumes must be other, distinct books"
            raise ValueError(message)
        if (self.kind == "spoiler_trap") != (self.hidden_fact is not None):
            message = "only spoiler traps carry a hidden fact"
            raise ValueError(message)
        return self


def read_jsonl[Case: BaseModel](
    name: str, model: type[Case], limit: int | None = None
) -> list[Case]:
    lines = (DATASETS_DIR / f"{name}.jsonl").read_text(encoding="utf-8").splitlines()
    cases = [model.model_validate_json(line) for line in lines if line.strip()]
    return take(cases, limit)


def take[Item](items: Sequence[Item], limit: int | None) -> list[Item]:
    return list(items if limit is None else items[:limit])
