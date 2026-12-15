from app.modules.lexicon.form_pattern import form_pattern
from app.modules.lexicon.models import IrregularVerb
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import create_lexeme


async def add_verb(
    session: AsyncSession, base: str, past_simple: str, past_participle: str
) -> IrregularVerb:
    lexeme = await create_lexeme(session, base)
    lexeme.ipa = f"/{base}/"
    lexeme.audio_url = f"https://audio.test/{base}.mp3"
    verb = IrregularVerb(
        base_lexeme_id=lexeme.id,
        past_simple=past_simple,
        past_participle=past_participle,
        form_pattern=form_pattern(base, past_simple, past_participle),
        past_simple_audio_url=f"https://audio.test/{past_simple}.mp3",
        translation="перевод",
    )
    session.add(verb)
    await session.flush()
    return verb
