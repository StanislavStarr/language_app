from itertools import pairwise

from app.modules.book_qa.chunker import (
    PARAGRAPH_SEPARATOR,
    SourceParagraph,
    chunk_book,
    chunk_tokens,
    estimate_tokens,
)
from app.modules.book_qa.constants import MAX_CHUNK_TOKENS


def paragraph(position: int, words: int, chapter: int = 1) -> SourceParagraph:
    return SourceParagraph(chapter, position, " ".join(f"w{position}" for _ in range(words)))


def tokens_of(text: str) -> int:
    return estimate_tokens(text.replace(PARAGRAPH_SEPARATOR, " "))


def test_a_book_without_paragraphs_has_no_chunks() -> None:
    assert chunk_book([]) == []


def test_short_paragraphs_are_packed_into_one_chunk() -> None:
    chunks = chunk_book([paragraph(0, 50), paragraph(1, 50), paragraph(2, 50)])

    assert [(chunk.start_position, chunk.end_position) for chunk in chunks] == [(0, 2)]
    assert chunks[0].text.count(PARAGRAPH_SEPARATOR) == 2


def test_chunks_stay_within_the_token_limit() -> None:
    chunks = chunk_book([paragraph(position, 60) for position in range(40)])

    assert len(chunks) > 1
    assert all(tokens_of(chunk.text) <= MAX_CHUNK_TOKENS for chunk in chunks)


def test_consecutive_chunks_overlap_by_one_paragraph() -> None:
    chunks = chunk_book([paragraph(position, 100) for position in range(8)])

    assert len(chunks) > 1
    for previous, following in pairwise(chunks):
        assert following.start_position == previous.end_position
    assert chunks[0].start_position == 0
    assert chunks[-1].end_position == 7


def test_every_paragraph_is_covered() -> None:
    chunks = chunk_book([paragraph(position, 90) for position in range(20)])

    covered = {
        position
        for chunk in chunks
        for position in range(chunk.start_position, chunk.end_position + 1)
    }

    assert covered == set(range(20))


def test_a_paragraph_over_the_limit_becomes_a_chunk_of_its_own() -> None:
    chunks = chunk_book([paragraph(0, 50), paragraph(1, 500), paragraph(2, 50)])

    assert [(chunk.start_position, chunk.end_position) for chunk in chunks] == [
        (0, 0),
        (1, 1),
        (2, 2),
    ]
    assert tokens_of(chunks[1].text) > MAX_CHUNK_TOKENS


def test_chunks_never_cross_a_chapter() -> None:
    chunks = chunk_book(
        [
            paragraph(0, 50, chapter=1),
            paragraph(1, 50, chapter=1),
            paragraph(2, 50, chapter=2),
            paragraph(3, 50, chapter=2),
        ]
    )

    assert [(chunk.chapter_id, chunk.start_position, chunk.end_position) for chunk in chunks] == [
        (1, 0, 1),
        (2, 2, 3),
    ]


def test_a_chapter_does_not_start_with_the_overlap_of_the_previous_one() -> None:
    chunks = chunk_book([paragraph(0, 300, chapter=1), paragraph(1, 300, chapter=2)])

    assert [chunk.start_position for chunk in chunks] == [0, 1]


def test_paragraphs_are_chunked_in_reading_order() -> None:
    chunks = chunk_book([paragraph(1, 20), paragraph(0, 20)])

    assert chunks[0].text.startswith("w0")


def test_chunk_tokens_add_up_the_paragraphs_the_way_the_chunker_counts_them() -> None:
    chunks = chunk_book([paragraph(position, 90) for position in range(12)])

    assert all(chunk_tokens(chunk.text) <= MAX_CHUNK_TOKENS for chunk in chunks)
