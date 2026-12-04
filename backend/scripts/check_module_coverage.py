import sys
from pathlib import Path

from pydantic import BaseModel

COVERAGE_FILE = Path(__file__).resolve().parents[1] / "coverage.json"
CHECKED_MODULES = ("lexicon", "books", "book_qa", "study")
MINIMUM_PERCENT = 80.0


class Summary(BaseModel):
    covered_lines: int
    num_statements: int


class FileReport(BaseModel):
    summary: Summary


class Report(BaseModel):
    files: dict[str, FileReport]


def module_percent(report: Report, module: str) -> float:
    summaries = [
        file.summary for name, file in report.files.items() if f"app/modules/{module}/" in name
    ]
    if not summaries:
        message = f"no coverage data for module {module}"
        raise LookupError(message)
    total = sum(summary.num_statements for summary in summaries)
    covered = sum(summary.covered_lines for summary in summaries)
    return 100.0 * covered / total if total else 0.0


def main() -> int:
    report = Report.model_validate_json(COVERAGE_FILE.read_text())
    failed = False
    for module in CHECKED_MODULES:
        percent = module_percent(report, module)
        print(f"{module:10} {percent:5.1f}%")
        failed = failed or percent < MINIMUM_PERCENT
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
