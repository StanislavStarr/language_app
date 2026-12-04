from app.integrations.dictionary.provider import DictionaryEntry
from app.modules.languages.repository import LanguageRepository
from app.modules.lexicon.lexeme_sources import LexemeSources
from app.modules.lexicon.lookup_target import LookupTarget
from app.modules.lexicon.repository import LexemeRepository
from sqlalchemy.ext.asyncio import AsyncSession
from tests.fakes.dictionary import FakeDictionaryProvider


def target_for(text: str) -> LookupTarget:
    return LookupTarget(text=text, candidates=(text,), sentence=None, part_of_speech=None)


async def test_a_dictionary_entry_without_meanings_creates_no_lexeme(
    db_session: AsyncSession,
) -> None:
    english = await LanguageRepository(db_session).find_by_code("en")
    assert english is not None
    entry = DictionaryEntry(word="zzyzx", ipa=None, audio_url=None, meanings=())
    sources = LexemeSources(
        LexemeRepository(db_session), FakeDictionaryProvider({"zzyzx": entry}), english.id
    )

    created = await sources.from_dictionary(target_for("zzyzx"))

    assert created is None
    assert await LexemeRepository(db_session).find_exact(english.id, "zzyzx") is None
