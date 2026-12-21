from pydantic import BaseModel

from app.modules.lexicon.schemas import MeaningResponse


class PhrasalVerbResponse(BaseModel):
    id: int
    lexeme_id: int
    expression: str
    particle: str
    frequency_rank: int
    ipa: str | None
    audio_url: str | None
    forms: list[str]
    meanings: list[MeaningResponse]
