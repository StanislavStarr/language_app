from app.modules.lexicon.exceptions import LexemeNotFoundError
from app.modules.lexicon.models import Lexeme
from app.modules.lexicon.repository import LexemeRepository


async def require_lexeme(repository: LexemeRepository, lexeme_id: int) -> Lexeme:
    lexeme = await repository.get(lexeme_id)
    if lexeme is None:
        raise LexemeNotFoundError(lexeme_id)
    return lexeme
