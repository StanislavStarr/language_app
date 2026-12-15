import json
from pathlib import Path

import pytest
from app.modules.languages.service import build_language_service
from app.modules.lexicon.enums import FormPattern
from app.modules.lexicon.irregular_import import (
    FormMismatch,
    IrregularVerbDataError,
    IrregularVerbEntry,
    IrregularVerbImporter,
    read_entries,
    variants,
)
from app.modules.lexicon.models import IrregularVerb, Lexeme
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_lexeme

DATA_FILE = Path("scripts/data/irregular_verbs.json")


def entry(
    base: str = "go",
    past_simple: str = "went",
    past_participle: str = "gone",
    translation: str = "идти",
) -> IrregularVerbEntry:
    return IrregularVerbEntry(
        base=base,
        past_simple=past_simple,
        past_participle=past_participle,
        translation=translation,
    )


async def with_audio(session: AsyncSession, word: str, url: str | None) -> Lexeme:
    lexeme = await create_lexeme(session, word)
    lexeme.audio_url = url
    await session.flush()
    return lexeme


async def stored(session: AsyncSession) -> list[IrregularVerb]:
    return list(await session.scalars(select(IrregularVerb)))


def test_the_bundled_file_is_valid_and_large_enough() -> None:
    entries = read_entries(DATA_FILE)

    assert len(entries) >= 140
    assert {"go", "be", "take", "write"} <= {item.base for item in entries}


def test_every_translation_in_the_bundled_file_is_unique() -> None:
    translations = [item.translation for item in read_entries(DATA_FILE)]

    assert len(set(translations)) == len(translations)


def test_variants_are_split_and_normalized() -> None:
    assert variants("Burnt / burned") == ["burnt", "burned"]
    assert variants("went") == ["went"]


def test_a_file_with_a_malformed_entry_is_refused(tmp_path: Path) -> None:
    path = tmp_path / "verbs.json"
    path.write_text(json.dumps([{"base": "go", "past_simple": "went"}]), encoding="utf-8")

    with pytest.raises(IrregularVerbDataError):
        read_entries(path)


def test_a_file_with_a_blank_or_extra_field_is_refused(tmp_path: Path) -> None:
    path = tmp_path / "verbs.json"
    blank = {"base": "go", "past_simple": " ", "past_participle": "gone", "translation": "x"}
    path.write_text(json.dumps([blank]), encoding="utf-8")
    with pytest.raises(IrregularVerbDataError):
        read_entries(path)

    extra = {**blank, "past_simple": "went", "note": "?"}
    path.write_text(json.dumps([extra]), encoding="utf-8")
    with pytest.raises(IrregularVerbDataError):
        read_entries(path)


def test_duplicate_base_forms_are_refused(tmp_path: Path) -> None:
    path = tmp_path / "verbs.json"
    same = {"base": "Go", "past_simple": "went", "past_participle": "gone", "translation": "x"}
    path.write_text(json.dumps([same, {**same, "base": "go"}]), encoding="utf-8")

    with pytest.raises(IrregularVerbDataError):
        read_entries(path)


def test_a_missing_or_broken_file_is_refused(tmp_path: Path) -> None:
    broken = tmp_path / "broken.json"
    broken.write_text("{", encoding="utf-8")

    for path in (tmp_path / "absent.json", broken):
        with pytest.raises(IrregularVerbDataError):
            read_entries(path)


async def test_a_verb_is_stored_with_the_audio_of_its_forms(db_session: AsyncSession) -> None:
    go = await create_lexeme(db_session, "go", forms=["went", "gone"])
    await with_audio(db_session, "went", "https://audio.test/went.mp3")
    await with_audio(db_session, "gone", "https://audio.test/gone.mp3")

    report = await IrregularVerbImporter(
        db_session, build_language_service(db_session)
    ).import_entries([entry()])

    [verb] = await stored(db_session)
    assert (report.imported, report.missing_base, report.mismatches) == (1, [], [])
    assert verb.base_lexeme_id == go.id
    assert (verb.past_simple, verb.past_participle, verb.translation) == ("went", "gone", "идти")
    assert verb.past_simple_audio_url == "https://audio.test/went.mp3"
    assert verb.past_participle_audio_url == "https://audio.test/gone.mp3"


@pytest.mark.parametrize(
    ("base", "past_simple", "past_participle", "expected"),
    [
        ("go", "went", "gone", FormPattern.ALL_DIFFERENT),
        ("bend", "bent", "bent", FormPattern.SAME_PAST_FORMS),
        ("come", "came", "come", FormPattern.SAME_BASE_AND_PARTICIPLE),
        ("put", "put", "put", FormPattern.ALL_SAME),
        ("burn", "burnt / burned", "burnt / burned", FormPattern.SAME_PAST_FORMS),
        ("get", "got", "got / gotten", FormPattern.ALL_DIFFERENT),
    ],
)
async def test_a_verb_is_stored_with_its_form_pattern(
    db_session: AsyncSession,
    base: str,
    past_simple: str,
    past_participle: str,
    expected: FormPattern,
) -> None:
    await create_lexeme(
        db_session,
        base,
        forms=sorted({*variants(past_simple), *variants(past_participle)} - {base}),
    )

    await IrregularVerbImporter(db_session, build_language_service(db_session)).import_entries(
        [entry(base, past_simple, past_participle)]
    )

    [verb] = await stored(db_session)
    assert verb.form_pattern == expected


async def test_a_second_import_corrects_the_form_pattern(db_session: AsyncSession) -> None:
    await create_lexeme(db_session, "go", forms=["went", "gone"])
    importer = IrregularVerbImporter(db_session, build_language_service(db_session))
    await importer.import_entries([entry()])
    [verb] = await stored(db_session)
    verb.form_pattern = FormPattern.ALL_SAME
    await db_session.flush()

    await importer.import_entries([entry()])

    await db_session.refresh(verb)
    assert verb.form_pattern == FormPattern.ALL_DIFFERENT


async def test_a_form_without_a_lexeme_has_no_audio(db_session: AsyncSession) -> None:
    await create_lexeme(db_session, "go", forms=["went", "gone"])

    await IrregularVerbImporter(db_session, build_language_service(db_session)).import_entries(
        [entry()]
    )

    [verb] = await stored(db_session)
    assert (verb.past_simple_audio_url, verb.past_participle_audio_url) == (None, None)


async def test_the_audio_of_the_first_variant_is_used(db_session: AsyncSession) -> None:
    await create_lexeme(db_session, "get", forms=["got", "gotten"])
    await with_audio(db_session, "got", "https://audio.test/got.mp3")
    await with_audio(db_session, "gotten", "https://audio.test/gotten.mp3")

    await IrregularVerbImporter(db_session, build_language_service(db_session)).import_entries(
        [entry("get", "got", "got / gotten", "получать")]
    )

    [verb] = await stored(db_session)
    assert verb.past_participle_audio_url == "https://audio.test/got.mp3"
    assert verb.past_participle == "got / gotten"


async def test_importing_twice_updates_instead_of_duplicating(db_session: AsyncSession) -> None:
    await create_lexeme(db_session, "go", forms=["went", "gone"])
    importer = IrregularVerbImporter(db_session, build_language_service(db_session))

    await importer.import_entries([entry()])
    await importer.import_entries([entry(translation="ходить")])

    [verb] = await stored(db_session)
    assert verb.translation == "ходить"


async def test_a_form_the_lexicon_does_not_know_is_reported_but_the_verb_is_kept(
    db_session: AsyncSession,
) -> None:
    await create_lexeme(db_session, "go", forms=["went"])

    report = await IrregularVerbImporter(
        db_session, build_language_service(db_session)
    ).import_entries([entry()])

    assert report.mismatches == [FormMismatch("go", ("gone",))]
    assert report.imported == 1
    assert len(await stored(db_session)) == 1


async def test_a_verb_without_a_base_lexeme_is_reported_and_skipped(
    db_session: AsyncSession,
) -> None:
    report = await IrregularVerbImporter(
        db_session, build_language_service(db_session)
    ).import_entries([entry("zzz")])

    assert (report.imported, report.missing_base) == (0, ["zzz"])
    assert await stored(db_session) == []


async def test_a_dry_run_checks_but_stores_nothing(db_session: AsyncSession) -> None:
    await create_lexeme(db_session, "go", forms=["went"])

    report = await IrregularVerbImporter(
        db_session, build_language_service(db_session)
    ).import_entries([entry()], dry_run=True)

    assert report.mismatches == [FormMismatch("go", ("gone",))]
    assert await stored(db_session) == []


async def test_the_base_form_itself_counts_as_a_known_form(db_session: AsyncSession) -> None:
    await create_lexeme(db_session, "cut")

    report = await IrregularVerbImporter(
        db_session, build_language_service(db_session)
    ).import_entries([entry("cut", "cut", "cut", "резать")])

    assert report.mismatches == []
