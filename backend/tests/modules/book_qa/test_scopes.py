from uuid import UUID

from app.modules.book_qa.scopes import WHOLE_BOOK, search_scopes
from app.modules.book_qa.search_types import SearchScope

CURRENT = UUID(int=3)
FIRST = UUID(int=1)
SECOND = UUID(int=2)


def test_a_book_outside_a_series_is_searched_up_to_the_reading_position_only() -> None:
    assert search_scopes(CURRENT, 40, []) == [SearchScope(CURRENT, 40)]


def test_earlier_volumes_are_searched_completely_and_the_current_one_up_to_the_position() -> None:
    assert search_scopes(CURRENT, 40, [FIRST, SECOND]) == [
        SearchScope(FIRST, WHOLE_BOOK),
        SearchScope(SECOND, WHOLE_BOOK),
        SearchScope(CURRENT, 40),
    ]
