import importlib
import importlib.util
import pkgutil

import app.modules


def load_all_models() -> None:
    for module in pkgutil.iter_modules(app.modules.__path__):
        if importlib.util.find_spec(f"app.modules.{module.name}.models") is not None:
            importlib.import_module(f"app.modules.{module.name}.models")
