from app.modules.books.parsers.chapter_headings import clean_heading_text
from app.modules.books.parsers.gutenberg_frame import (
    drop_edition_note,
    is_front_matter_title,
    trim_to_book,
)
from app.modules.books.parsers.html_blocks import Block


def blocks(*texts: str) -> list[Block]:
    return [Block(text, heading=False) for text in texts]


def texts(documents: list[list[Block]]) -> list[list[str]]:
    return [[block.text for block in document] for document in documents]


def test_text_before_start_and_after_end_is_removed_across_documents() -> None:
    documents = [
        blocks("licence", "*** START OF THE PROJECT GUTENBERG EBOOK X ***", "Title"),
        blocks("Chapter text.", "*** END OF THE PROJECT GUTENBERG EBOOK X ***", "legal"),
        blocks("more legal"),
    ]

    assert texts(trim_to_book(documents)) == [["Title"], ["Chapter text."], []]


def test_a_book_without_markers_is_left_untouched() -> None:
    documents = [blocks("One."), blocks("Two.")]

    assert texts(trim_to_book(documents)) == [["One."], ["Two."]]


def test_a_marker_quoted_inside_a_paragraph_is_not_a_frame() -> None:
    quote = 'He read "*** START OF THE PROJECT GUTENBERG EBOOK" aloud.'

    assert texts(trim_to_book([blocks("Before.", quote, "After.")])) == [
        ["Before.", quote, "After."]
    ]


def test_an_end_marker_without_a_start_cuts_only_the_tail() -> None:
    documents = [blocks("Story.", "*** END OF THIS PROJECT GUTENBERG EBOOK X ***", "legal")]

    assert texts(trim_to_book(documents)) == [["Story."]]


def test_the_edition_note_and_its_file_numbers_are_dropped() -> None:
    note = blocks(
        "Intro.",
        "There are several editions of this ebook in the Project Gutenberg collection. x",
        "46",
        "(Original First Edition Cover)",
        "19337",
        "Real text.",
    )

    assert [b.text for b in drop_edition_note(note)] == ["Intro.", "Real text."]


def test_front_matter_titles_ignore_case_and_trailing_punctuation() -> None:
    assert is_front_matter_title("CONTENTS")
    assert is_front_matter_title("List of Illustrations.")
    assert not is_front_matter_title("Contents of the Box")


def test_an_illustration_caption_before_the_chapter_keyword_is_cut_off() -> None:
    assert clean_heading_text("I hope Mr. Bingley will like it. CHAPTER II.") == "CHAPTER II."
    assert clean_heading_text("He rode a black horse.\nCHAPTER III.") == "CHAPTER III."


def test_headings_that_merely_mention_a_chapter_are_not_cut() -> None:
    assert clean_heading_text("The Book of Chapter 3") == "The Book of Chapter 3"
    assert clean_heading_text("CHAPTER IV.") == "CHAPTER IV."
    assert clean_heading_text("PREFACE.") == "PREFACE."
