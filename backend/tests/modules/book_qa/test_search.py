from collections.abc import Sequence
from uuid import UUID, uuid4

import pytest
from app.core.config import Settings
from app.modules.book_qa.repository import ChunkRepository, ChunkRow
from app.modules.book_qa.search import (
    ChunkSearch,
    params_from_settings,
    reciprocal_rank_fusion,
)
from app.modules.book_qa.search_types import ChunkHit, SearchParams, SearchScope
from app.modules.books.enums import BookFormat
from app.modules.books.models import Book, BookChapter
from sqlalchemy.ext.asyncio import AsyncSession
from tests.fakes.embeddings import fake_vector

PARAMS = SearchParams(vector_candidates=20, fts_candidates=20, rrf_k=60, top_k=6)


async def new_book(session: AsyncSession, chunks: Sequence[tuple[int, str]]) -> UUID:
    book = Book(title="b", format=BookFormat.TXT, file_sha256=uuid4().hex.ljust(64, "0"))
    session.add(book)
    await session.flush()
    chapter = BookChapter(book_id=book.id, chapter_index=0, title="One")
    session.add(chapter)
    await session.flush()
    await ChunkRepository(session).replace_chunks(
        book.id,
        [
            ChunkRow(
                book_id=book.id,
                chapter_id=chapter.id,
                start_position=end,
                end_position=end,
                text=text,
                embedding=fake_vector(text),
            )
            for end, text in chunks
        ],
    )
    return book.id


def search_for(session: AsyncSession, params: SearchParams = PARAMS) -> ChunkSearch:
    return ChunkSearch(ChunkRepository(session), params)


def texts(hits: Sequence[ChunkHit]) -> list[str]:
    return [hit.text for hit in hits]


def test_a_chunk_ranked_by_both_lists_beats_chunks_ranked_by_one() -> None:
    assert reciprocal_rank_fusion([[1, 2, 3], [3, 4]], k=60, limit=10) == [3, 1, 2, 4]


def test_the_fusion_keeps_only_the_best_chunks_and_ignores_empty_lists() -> None:
    assert reciprocal_rank_fusion([[1, 2, 3], []], k=60, limit=2) == [1, 2]
    assert reciprocal_rank_fusion([], k=60, limit=2) == []


def test_ties_are_broken_by_the_chunk_id() -> None:
    assert reciprocal_rank_fusion([[5], [2]], k=60, limit=2) == [2, 5]


def test_the_rank_constant_changes_how_much_the_first_place_is_worth() -> None:
    first_only = list(range(1, 11))
    both_lists = [*range(11, 20), 10]

    assert reciprocal_rank_fusion([first_only, both_lists], k=1, limit=1) == [1]
    assert reciprocal_rank_fusion([first_only, both_lists], k=60, limit=1) == [10]


def test_search_parameters_come_from_the_settings() -> None:
    params = params_from_settings(
        Settings(rag_vector_candidates=7, rag_fts_candidates=8, rag_rrf_k=9, rag_top_k=3)
    )

    assert params == SearchParams(7, 8, 9, 3)


async def test_a_chunk_after_the_reading_position_is_never_returned_even_if_it_matches_best(
    db_session: AsyncSession,
) -> None:
    spoiler = "The butler killed the duke in the library."
    book_id = await new_book(
        db_session, [(1, "A quiet morning in the village."), (9, spoiler), (10, "The end.")]
    )

    hits = await search_for(db_session).search(
        [SearchScope(book_id, 5)], fake_vector(spoiler), "butler killed duke library"
    )

    assert texts(hits) == ["A quiet morning in the village."]


async def test_the_position_limit_includes_a_chunk_that_ends_exactly_there(
    db_session: AsyncSession,
) -> None:
    book_id = await new_book(db_session, [(5, "The butler waited."), (6, "The butler left.")])

    hits = await search_for(db_session).search(
        [SearchScope(book_id, 5)], fake_vector("The butler waited."), "butler"
    )

    assert texts(hits) == ["The butler waited."]


async def test_a_query_without_full_text_matches_still_finds_chunks_by_meaning(
    db_session: AsyncSession,
) -> None:
    book_id = await new_book(
        db_session, [(1, "A quiet morning in the village."), (2, "Rain fell on the roofs.")]
    )

    hits = await search_for(db_session).search(
        [SearchScope(book_id, 9)], fake_vector("Rain fell on the roofs."), "zzzz qqqq"
    )

    assert texts(hits)[0] == "Rain fell on the roofs."
    assert len(hits) == 2


async def test_a_query_of_stop_words_only_does_not_break_the_search(
    db_session: AsyncSession,
) -> None:
    book_id = await new_book(db_session, [(1, "The tea was cold.")])

    hits = await search_for(db_session).search(
        [SearchScope(book_id, 9)], fake_vector("The tea was cold."), "the of and"
    )

    assert texts(hits) == ["The tea was cold."]


async def test_a_chunk_found_only_by_words_is_returned_too(db_session: AsyncSession) -> None:
    book_id = await new_book(db_session, [(1, "A kingfisher sat on the rail."), (2, "Nothing.")])
    params = SearchParams(vector_candidates=1, fts_candidates=5, rrf_k=60, top_k=6)

    hits = await search_for(db_session, params).search(
        [SearchScope(book_id, 9)], fake_vector("Nothing."), "kingfisher"
    )

    assert set(texts(hits)) == {"Nothing.", "A kingfisher sat on the rail."}


async def test_the_result_is_limited_to_the_top_k(db_session: AsyncSession) -> None:
    book_id = await new_book(db_session, [(n, f"Chunk number {n}.") for n in range(1, 12)])

    hits = await search_for(db_session).search(
        [SearchScope(book_id, 99)], fake_vector("Chunk number 3."), "chunk"
    )

    assert len(hits) == PARAMS.top_k
    assert hits[0].text == "Chunk number 3."


async def test_only_the_requested_books_are_searched(db_session: AsyncSession) -> None:
    mine = await new_book(db_session, [(1, "The dragon slept in the cave.")])
    other = await new_book(db_session, [(1, "The dragon woke in the other cave.")])

    hits = await search_for(db_session).search(
        [SearchScope(mine, 9)], fake_vector("The dragon woke in the other cave."), "dragon"
    )

    assert {hit.book_id for hit in hits} == {mine}
    assert other not in {hit.book_id for hit in hits}


async def test_every_scope_has_its_own_position_limit(db_session: AsyncSession) -> None:
    first = await new_book(db_session, [(2, "Volume one early."), (8, "Volume one late.")])
    second = await new_book(db_session, [(3, "Volume two early."), (9, "Volume two late.")])

    hits = await search_for(db_session).search(
        [SearchScope(first, 99), SearchScope(second, 3)], fake_vector("Volume"), "volume"
    )

    assert set(texts(hits)) == {"Volume one early.", "Volume one late.", "Volume two early."}


async def test_without_scopes_nothing_is_searched(db_session: AsyncSession) -> None:
    await new_book(db_session, [(1, "Anything.")])

    assert await search_for(db_session).search([], fake_vector("Anything."), "anything") == []


@pytest.mark.parametrize("max_position", [-1, 0])
async def test_a_position_before_every_chunk_finds_nothing(
    db_session: AsyncSession, max_position: int
) -> None:
    book_id = await new_book(db_session, [(1, "Something.")])

    hits = await search_for(db_session).search(
        [SearchScope(book_id, max_position)], fake_vector("Something."), "something"
    )

    assert hits == []
