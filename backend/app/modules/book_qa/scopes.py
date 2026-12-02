from collections.abc import Sequence
from uuid import UUID

from app.modules.book_qa.search_types import SearchScope

WHOLE_BOOK = 2**31 - 1


def search_scopes(
    book_id: UUID, reading_position: int, earlier_volumes: Sequence[UUID]
) -> list[SearchScope]:
    return [
        *(SearchScope(volume_id, WHOLE_BOOK) for volume_id in earlier_volumes),
        SearchScope(book_id, reading_position),
    ]
