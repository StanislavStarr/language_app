import pytest
from app.modules.books.enums import BookErrorCode
from app.modules.books.parsers.constants import TXT_CHUNK_WORDS
from app.modules.books.parsers.model import BookParseError
from app.modules.books.parsers.txt import parse_txt
from tests.modules.books.parsers.book_builders import english_paragraphs

GUTENBERG = """The Project Gutenberg eBook of A Test Book

Title: A Test Book
Author: Ann Writer

*** START OF THE PROJECT GUTENBERG EBOOK A TEST BOOK ***

CHAPTER I.
Down the Hole

{one}

{two}

CHAPTER II.

{three}

*** END OF THE PROJECT GUTENBERG EBOOK A TEST BOOK ***

License text that must not be part of the book.
"""


def gutenberg() -> bytes:
    one, two, three = english_paragraphs(3)
    return GUTENBERG.format(one=one, two=two, three=three).encode()


def test_the_gutenberg_frame_is_removed_and_metadata_is_read() -> None:
    book = parse_txt(gutenberg())

    assert (book.title, book.author) == ("A Test Book", "Ann Writer")
    text = " ".join(p.text for c in book.chapters for p in c.paragraphs)
    assert "License text" not in text
    assert "Project Gutenberg" not in text


def test_chapter_headings_with_subtitles_split_the_book() -> None:
    book = parse_txt(gutenberg())

    assert [chapter.title for chapter in book.chapters] == [
        "CHAPTER I. Down the Hole",
        "CHAPTER II.",
    ]
    assert [len(chapter.paragraphs) for chapter in book.chapters] == [2, 1]


def test_hard_wrapped_lines_are_joined_into_paragraphs() -> None:
    wrapped = (
        "CHAPTER I\n\nThe cat sat on\nthe mat and looked\nat the dog.\n\n"
        "CHAPTER II\n\nAnd so it went.\n"
    )

    book = parse_txt(wrapped.encode())

    assert book.chapters[0].paragraphs[0].text == "The cat sat on the mat and looked at the dog."


def test_a_subtitle_in_its_own_block_joins_the_heading() -> None:
    text = "CHAPTER I\n\nThe Beginning\n\nText one.\n\nCHAPTER II\n\nText two.\n"

    book = parse_txt(text.encode())

    assert [chapter.title for chapter in book.chapters] == [
        "CHAPTER I. The Beginning",
        "CHAPTER II",
    ]


def test_roman_numeral_headings_are_chapters() -> None:
    text = "I\n\nFirst chapter text goes here.\n\nII\n\nSecond chapter text goes here.\n"

    book = parse_txt(text.encode())

    assert [chapter.title for chapter in book.chapters] == ["I", "II"]


def test_text_before_the_first_heading_is_kept_as_the_beginning() -> None:
    text = "A short preface paragraph.\n\nCHAPTER I\n\nText one.\n\nCHAPTER II\n\nText two.\n"

    book = parse_txt(text.encode())

    assert [chapter.title for chapter in book.chapters] == ["Beginning", "CHAPTER I", "CHAPTER II"]


def test_a_book_without_headings_is_cut_into_parts_by_length() -> None:
    paragraphs = english_paragraphs(120)
    words = sum(len(text.split()) for text in paragraphs)

    book = parse_txt("\n\n".join(paragraphs).encode())

    assert len(book.chapters) == round(words / TXT_CHUNK_WORDS + 0.5)
    assert [c.title for c in book.chapters][:2] == ["Part 1", "Part 2"]
    assert sum(len(c.paragraphs) for c in book.chapters) == 120


def test_page_numbers_and_blank_noise_are_dropped() -> None:
    text = (
        "CHAPTER I\n\nReal text here.\n\n12\n\n   \n\n- 13 -\n\nMore real text.\n\n"
        "CHAPTER II\n\nEnd.\n"
    )

    book = parse_txt(text.encode())

    assert [p.text for p in book.chapters[0].paragraphs] == ["Real text here.", "More real text."]


@pytest.mark.parametrize(
    ("encoding", "prefix"),
    [("utf-8", b""), ("utf-8", b"\xef\xbb\xbf"), ("utf-16", b""), ("cp1252", b"")],
)
def test_common_encodings_are_decoded(encoding: str, prefix: bytes) -> None:
    text = "CHAPTER I\n\nThe café was “quiet” that morning.\n\nCHAPTER II\n\nIt rained.\n"

    book = parse_txt(prefix + text.encode(encoding))

    assert book.chapters[0].paragraphs[0].text == "The café was “quiet” that morning."


def test_windows_line_endings_are_handled() -> None:
    text = "CHAPTER I\r\n\r\nFirst line\r\nsecond line.\r\n\r\nCHAPTER II\r\n\r\nText.\r\n"

    book = parse_txt(text.encode())

    assert book.chapters[0].paragraphs[0].text == "First line second line."


def test_undecodable_bytes_are_a_corrupted_file() -> None:
    with pytest.raises(BookParseError) as caught:
        parse_txt(bytes(range(128, 256)) * 50)

    assert caught.value.code in {BookErrorCode.CORRUPTED_FILE}


def test_a_paragraph_that_starts_with_a_keyword_is_not_a_chapter() -> None:
    text = (
        "Part of me wanted to leave the house at once.\n\nBook learning was never enough.\n\n"
        "ACT quickly.\n\nCIVIL\n\nThe end of the story is near and the night is long.\n"
    )

    book = parse_txt(text.encode())

    assert len(book.chapters) == 1
    assert book.chapters[0].paragraphs[0].text == "Part of me wanted to leave the house at once."


def test_headings_with_numbers_words_and_numerals_are_recognised() -> None:
    text = (
        "Book One\n\nText a.\n\nPART 2\n\nText b.\n\nChapter the Last\n\nText c.\n\n"
        "Chapter Twelve: The End\n\nText d.\n"
    )

    titles = [chapter.title for chapter in parse_txt(text.encode()).chapters]

    assert titles == ["Book One", "PART 2", "Chapter Twelve: The End"]


def test_title_lines_in_the_body_do_not_become_the_book_title() -> None:
    text = "Title: not a title\n\nSome text.\n\nCHAPTER I\n\nText.\n\nCHAPTER II\n\nMore.\n"

    book = parse_txt(text.encode())

    assert (book.title, book.author) == (None, None)


def test_a_title_does_not_swallow_the_next_line() -> None:
    header = "Title:\nAuthor: Someone\n\n*** START OF THE PROJECT GUTENBERG EBOOK X ***\n\nText.\n"

    book = parse_txt(header.encode())

    assert (book.title, book.author) == (None, "Someone")


def test_a_text_without_blank_lines_is_read_line_by_line() -> None:
    lines = "\n".join(english_paragraphs(30))

    book = parse_txt(lines.encode())

    assert sum(len(chapter.paragraphs) for chapter in book.chapters) == 30
