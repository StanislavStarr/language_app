from pydantic import BaseModel

from app.modules.lexicon.enums import FormPattern


class IrregularVerbResponse(BaseModel):
    id: int
    base: str
    base_ipa: str | None
    base_audio_url: str | None
    past_simple: str
    past_simple_audio_url: str | None
    past_participle: str
    past_participle_audio_url: str | None
    form_pattern: FormPattern
    translation: str
