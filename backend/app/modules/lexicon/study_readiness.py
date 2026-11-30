from sqlalchemy import Select, select

from app.modules.lexicon.models import MeaningContent, Translation


def translated_meaning_ids(language_id: int) -> Select[int]:
    return select(Translation.meaning_id).where(Translation.language_id == language_id)


def defined_content_ids() -> Select[int]:
    return select(MeaningContent.id).where(
        MeaningContent.definition.is_not(None), MeaningContent.definition != ""
    )
