import json
from pathlib import Path

import pytest
from app.modules.languages.service import build_language_service
from app.modules.lexicon.enums import LexemeType
from app.modules.lexicon.models import Lexeme, PhrasalVerb
from app.modules.lexicon.phrasal_import import (
    PhrasalVerbDataError,
    PhrasalVerbEntry,
    PhrasalVerbImporter,
    read_entries,
)
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_lexeme, create_meaning

DATA_FILE = Path(__file__).resolve().parents[3] / "scripts/data/phrasal_verbs.json"


def entry(
    expression: str = "look for", base_verb: str = "look", particle: str = "for", rank: int = 1
) -> PhrasalVerbEntry:
    return PhrasalVerbEntry(
        expression=expression, base_verb=base_verb, particle=particle, frequency_rank=rank
    )


async def phrase_with_meaning(session: AsyncSession, expression: str) -> Lexeme:
    lexeme = await create_lexeme(session, expression, lexeme_type=LexemeType.PHRASE)
    await create_meaning(session, lexeme, "To search.", 0)
    return lexeme


async def stored(session: AsyncSession) -> list[PhrasalVerb]:
    return list(await session.scalars(select(PhrasalVerb)))


def importer(session: AsyncSession) -> PhrasalVerbImporter:
    return PhrasalVerbImporter(session, build_language_service(session))


def write(path: Path, *items: dict[str, object]) -> Path:
    path.write_text(json.dumps(list(items)), encoding="utf-8")
    return path


def raw(**fields: object) -> dict[str, object]:
    return {
        "expression": "look for",
        "base_verb": "look",
        "particle": "for",
        "frequency_rank": 1,
        **fields,
    }


def test_the_bundled_file_is_valid_and_has_the_wanted_size() -> None:
    entries = read_entries(DATA_FILE)
    expressions = {item.expression for item in entries}

    assert 200 <= len(entries) <= 300
    assert {"look for", "look after", "deal with", "take care of"} <= expressions
    assert [item.frequency_rank for item in entries] == sorted(
        item.frequency_rank for item in entries
    )


@pytest.mark.parametrize(
    "fields",
    [
        {"expression": "look"},
        {"base_verb": "see"},
        {"particle": "up"},
        {"expression": "look forward to", "particle": "to"},
        {"frequency_rank": 0},
        {"expression": " "},
        {"note": "?"},
    ],
)
def test_an_inconsistent_entry_is_refused(tmp_path: Path, fields: dict[str, object]) -> None:
    with pytest.raises(PhrasalVerbDataError):
        read_entries(write(tmp_path / "list.json", raw(**fields)))


def test_expressions_are_normalized(tmp_path: Path) -> None:
    [item] = read_entries(
        write(tmp_path / "list.json", raw(expression=" Look  FOR ", base_verb="Look"))
    )

    assert (item.expression, item.base_verb) == ("look for", "look")


def test_duplicate_expressions_and_ranks_are_refused(tmp_path: Path) -> None:
    other = raw(expression="look after", particle="after")
    with pytest.raises(PhrasalVerbDataError):
        read_entries(write(tmp_path / "list.json", raw(), raw(frequency_rank=2)))
    with pytest.raises(PhrasalVerbDataError):
        read_entries(write(tmp_path / "list.json", raw(), other))


def test_a_missing_or_broken_file_is_refused(tmp_path: Path) -> None:
    broken = tmp_path / "broken.json"
    broken.write_text("{", encoding="utf-8")

    for path in (tmp_path / "absent.json", broken):
        with pytest.raises(PhrasalVerbDataError):
            read_entries(path)


async def test_a_phrasal_verb_is_linked_to_its_lexeme(db_session: AsyncSession) -> None:
    lexeme = await phrase_with_meaning(db_session, "look for")

    report = await importer(db_session).import_entries([entry()])

    [verb] = await stored(db_session)
    assert (report.imported, report.missing_lexeme, report.without_meaning) == (1, [], [])
    assert (verb.lexeme_id, verb.base_verb, verb.particle, verb.frequency_rank) == (
        lexeme.id,
        "look",
        "for",
        1,
    )


async def test_importing_twice_updates_instead_of_duplicating(db_session: AsyncSession) -> None:
    await phrase_with_meaning(db_session, "look for")

    await importer(db_session).import_entries([entry()])
    await importer(db_session).import_entries([entry(rank=7)])

    [verb] = await stored(db_session)
    assert verb.frequency_rank == 7


async def test_an_expression_without_a_lexeme_is_reported_and_not_created(
    db_session: AsyncSession,
) -> None:
    report = await importer(db_session).import_entries([entry()])

    assert (report.imported, report.missing_lexeme) == (0, ["look for"])
    assert await stored(db_session) == []
    assert await db_session.scalar(select(Lexeme.id).limit(1)) is None


async def test_a_lexeme_without_a_meaning_is_reported_and_skipped(db_session: AsyncSession) -> None:
    await create_lexeme(db_session, "look for", lexeme_type=LexemeType.PHRASE)

    report = await importer(db_session).import_entries([entry()])

    assert (report.imported, report.without_meaning) == (0, ["look for"])
    assert await stored(db_session) == []


async def test_a_dry_run_checks_but_stores_nothing(db_session: AsyncSession) -> None:
    await phrase_with_meaning(db_session, "look for")

    report = await importer(db_session).import_entries([entry()], dry_run=True)

    assert report.imported == 1
    assert await stored(db_session) == []


async def test_a_lexeme_cannot_have_two_rows(db_session: AsyncSession) -> None:
    lexeme = await phrase_with_meaning(db_session, "look for")
    db_session.add_all(
        PhrasalVerb(lexeme_id=lexeme.id, base_verb="look", particle="for", frequency_rank=rank)
        for rank in (1, 2)
    )

    with pytest.raises(IntegrityError):
        await db_session.flush()


async def test_a_rank_must_be_positive(db_session: AsyncSession) -> None:
    lexeme = await phrase_with_meaning(db_session, "look for")
    db_session.add(
        PhrasalVerb(lexeme_id=lexeme.id, base_verb="look", particle="for", frequency_rank=0)
    )

    with pytest.raises(IntegrityError):
        await db_session.flush()


async def test_deleting_the_lexeme_removes_the_row(db_session: AsyncSession) -> None:
    lexeme = await phrase_with_meaning(db_session, "look for")
    await importer(db_session).import_entries([entry()])

    await db_session.delete(lexeme)
    await db_session.flush()
    db_session.expire_all()

    assert await stored(db_session) == []


async def test_a_row_that_left_the_list_is_removed(db_session: AsyncSession) -> None:
    await phrase_with_meaning(db_session, "look for")
    await phrase_with_meaning(db_session, "look after")
    await importer(db_session).import_entries([entry(), entry("look after", "look", "after", 2)])

    report = await importer(db_session).import_entries([entry()])

    assert report.removed == 1
    assert [verb.base_verb for verb in await stored(db_session)] == ["look"]
    assert [verb.frequency_rank for verb in await stored(db_session)] == [1]


async def test_a_dry_run_removes_nothing(db_session: AsyncSession) -> None:
    await phrase_with_meaning(db_session, "look for")
    await importer(db_session).import_entries([entry()])

    await importer(db_session).import_entries([], dry_run=True)

    assert len(await stored(db_session)) == 1
