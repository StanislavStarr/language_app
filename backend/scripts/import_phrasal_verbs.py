import argparse
import asyncio
import sys
from collections.abc import Sequence
from pathlib import Path

from app.core.config import get_settings
from app.core.database import create_engine, create_session_factory
from app.core.models import load_all_models
from app.modules.languages.service import build_language_service
from app.modules.lexicon.phrasal_import import (
    ImportReport,
    PhrasalVerbDataError,
    PhrasalVerbImporter,
    read_entries,
)

DEFAULT_SOURCE = Path(__file__).resolve().parent / "data" / "phrasal_verbs.json"


def parse_arguments(arguments: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Link the curated phrasal verbs to the lexicon and check them"
    )
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args(arguments)


def render(report: ImportReport) -> str:
    lines = [f"{'would import' if report.dry_run else 'imported'}: {report.imported}"]
    if report.removed:
        lines.append(f"removed rows no longer in the list: {report.removed}")
    lines.extend(f"no lexeme: {expression}" for expression in report.missing_lexeme)
    lines.extend(f"no meaning: {expression}" for expression in report.without_meaning)
    return "\n".join(lines) + "\n"


async def run(source: Path, *, dry_run: bool) -> ImportReport:
    load_all_models()
    engine = create_engine(get_settings().database_url)
    try:
        async with create_session_factory(engine)() as session:
            return await PhrasalVerbImporter(
                session, build_language_service(session)
            ).import_entries(read_entries(source), dry_run=dry_run)
    finally:
        await engine.dispose()


def main() -> None:
    options = parse_arguments()
    try:
        report = asyncio.run(run(options.source, dry_run=options.dry_run))
    except PhrasalVerbDataError as error:
        sys.stderr.write(f"{error}\n")
        raise SystemExit(2) from error
    sys.stdout.write(render(report))
    raise SystemExit(1 if report.missing_lexeme or report.without_meaning else 0)


if __name__ == "__main__":
    main()
