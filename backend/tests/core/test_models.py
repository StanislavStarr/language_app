from app.core.database import Base
from app.core.models import load_all_models


def test_loading_all_models_registers_every_table_for_standalone_scripts() -> None:
    load_all_models()

    assert {"user", "book", "book_paragraph", "user_vocabulary_item", "lexeme"} <= set(
        Base.metadata.tables
    )
