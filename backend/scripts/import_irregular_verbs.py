import argparse
import asyncio
import sys
from collections.abc import Sequence
from pathlib import Path

from app.core.config import get_settings
from app.core.database import create_engine, create_session_factory
from app.core.models import load_all_models
from app.modules.languages.service import build_language_service
from app.modules.lexicon.irregular_import import (
    ImportReport,
    IrregularVerbDataError,
    IrregularVerbImporter,
    read_entries,
)

DEFAULT_SOURCE = Path(__file__).resolve().parent / "data" / "irregular_verbs.json"


def parse_arguments(arguments: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Load irregular verbs and check them against the lexicon"
    )
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args(arguments)


def render(report: ImportReport) -> str:
    lines = [f"{'would import' if report.dry_run else 'imported'}: {report.imported}"]
    lines.extend(f"no base lexeme: {base}" for base in report.missing_base)
    lines.extend(
        f"forms not in the lexicon: {mismatch.base}: {', '.join(mismatch.forms)}"
        for mismatch in report.mismatches
    )
    return "\n".join(lines) + "\n"


async def run(source: Path, *, dry_run: bool) -> ImportReport:
    load_all_models()
    engine = create_engine(get_settings().database_url)
    try:
        async with create_session_factory(engine)() as session:
            return await IrregularVerbImporter(
                session, build_language_service(session)
            ).import_entries(read_entries(source), dry_run=dry_run)
    finally:
        await engine.dispose()


def main() -> None:
    options = parse_arguments()
    try:
        report = asyncio.run(run(options.source, dry_run=options.dry_run))
    except IrregularVerbDataError as error:
        sys.stderr.write(f"{error}\n")
        raise SystemExit(2) from error
    sys.stdout.write(render(report))
    raise SystemExit(1 if report.missing_base or report.mismatches else 0)


if __name__ == "__main__":
    main()
