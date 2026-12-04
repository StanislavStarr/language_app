import importlib
import importlib.util
import json
import pkgutil
from pathlib import Path

import app.modules
from app.core.errors import AppError

ERROR_CODES_FILE = (
    Path(__file__).resolve().parents[2] / "mobile" / "src" / "shared" / "api" / "error-codes.json"
)
CORE_MODULES = ("app.core.health", "app.core.rate_limit")
FRAMEWORK_CODES = frozenset(
    {"validation_error", "not_found", "method_not_allowed", "http_error", "internal_error"}
)


def _subclasses(error: type[AppError]) -> set[type[AppError]]:
    found: set[type[AppError]] = set()
    for child in error.__subclasses__():
        found.add(child)
        found |= _subclasses(child)
    return found


def collect_error_codes() -> list[str]:
    for core_module in CORE_MODULES:
        importlib.import_module(core_module)
    for module in pkgutil.iter_modules(app.modules.__path__):
        if importlib.util.find_spec(f"app.modules.{module.name}.exceptions") is not None:
            importlib.import_module(f"app.modules.{module.name}.exceptions")
    declared = {error.code for error in _subclasses(AppError)} - {AppError.code}
    return sorted(declared | FRAMEWORK_CODES)


def export_error_codes(target: Path = ERROR_CODES_FILE) -> None:
    target.write_text(json.dumps(collect_error_codes(), indent=2) + "\n")


if __name__ == "__main__":
    export_error_codes()
