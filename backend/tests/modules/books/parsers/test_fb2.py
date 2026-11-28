import pytest
from app.modules.books.enums import BookErrorCode
from app.modules.books.parsers.fb2 import parse_fb2
from app.modules.books.parsers.model import BookParseError
from tests.modules.books.parsers.book_builders import build_fb2, english_paragraphs

SECTIONS = [("First", english_paragraphs(2)), ("Second", english_paragraphs(3, offset=1))]


def error_code(content: bytes) -> BookErrorCode:
    with pytest.raises(BookParseError) as caught:
        parse_fb2(content)
    return caught.value.code


def test_metadata_and_sections_become_chapters_and_paragraphs() -> None:
    book = parse_fb2(build_fb2(SECTIONS, title="Tales", first_name="Ann", last_name="Writer"))

    assert (book.title, book.author) == ("Tales", "Ann Writer")
    assert [chapter.title for chapter in book.chapters] == ["First", "Second"]
    assert [len(chapter.paragraphs) for chapter in book.chapters] == [2, 3]
    assert book.chapters[0].paragraphs[0].text == english_paragraphs(2)[0]


def test_nested_sections_epigraphs_and_poems_stay_inside_their_chapter() -> None:
    content = (
        b"<FictionBook><body><section><title><p>Part</p></title>"
        b"<epigraph><p>An epigraph line.</p><text-author>Someone</text-author></epigraph>"
        b"<section><title><p>Inner</p></title><p>Inner text here.</p></section>"
        b"<poem><stanza><v>First verse line</v><v>second verse line</v></stanza></poem>"
        b"<empty-line/><p>Last paragraph.</p></section></body></FictionBook>"
    )

    book = parse_fb2(content)

    assert [chapter.title for chapter in book.chapters] == ["Part"]
    assert [p.text for p in book.chapters[0].paragraphs] == [
        "An epigraph line.",
        "Someone",
        "Inner",
        "Inner text here.",
        "First verse line",
        "second verse line",
        "Last paragraph.",
    ]


def test_inline_markup_is_flattened() -> None:
    content = (
        b"<FictionBook><body><section><p>Some <emphasis>strong</emphasis> and "
        b'<a href="#n1">linked</a> words.</p></section></body></FictionBook>'
    )

    assert parse_fb2(content).chapters[0].paragraphs[0].text == "Some strong and linked words."


def test_notes_and_binary_data_are_not_part_of_the_text() -> None:
    notes = (
        '<body name="notes"><section><title><p>1</p></title><p>A footnote.</p></section></body>'
        "<binary id='cover' content-type='image/jpeg'>AAAA</binary>"
    )

    book = parse_fb2(build_fb2(SECTIONS, extra_bodies=notes))

    assert [chapter.title for chapter in book.chapters] == ["First", "Second"]


def test_a_body_without_sections_is_one_chapter() -> None:
    content = b"<FictionBook><body><p>Just a paragraph of plain text.</p></body></FictionBook>"

    book = parse_fb2(content)

    assert [chapter.title for chapter in book.chapters] == ["Chapter 1"]


def test_a_section_without_a_title_gets_a_numbered_one() -> None:
    content = (
        b"<FictionBook><body><section><p>Some text in a section.</p></section></body></FictionBook>"
    )

    assert parse_fb2(content).chapters[0].title == "Chapter 1"


def test_windows_1252_is_decoded_by_the_xml_declaration() -> None:
    content = (
        '<?xml version="1.0" encoding="windows-1252"?><FictionBook><body><section>'
        "<p>Café text</p></section></body></FictionBook>"
    ).encode("cp1252")

    assert parse_fb2(content).chapters[0].paragraphs[0].text == "Café text"


@pytest.mark.parametrize(
    "content",
    [
        b"this is not xml",
        b"<FictionBook><body><section>",
        b'<?xml version="1.0"?><!DOCTYPE f [<!ENTITY x SYSTEM "file:///etc/passwd">]>'
        b"<FictionBook><body><section><p>&x;</p></section></body></FictionBook>",
        b'<?xml version="1.0"?><!DOCTYPE f [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;">]>'
        b"<FictionBook><body><section><p>&b;</p></section></body></FictionBook>",
    ],
)
def test_broken_xml_and_entity_attacks_are_refused(content: bytes) -> None:
    assert error_code(content) == BookErrorCode.CORRUPTED_FILE


def test_extremely_nested_sections_are_refused_instead_of_crashing() -> None:
    depth = 5_000
    content = (
        "<FictionBook><body>"
        + "<section>" * depth
        + "<p>deep</p>"
        + "</section>" * depth
        + "</body></FictionBook>"
    ).encode()

    assert error_code(content) == BookErrorCode.CORRUPTED_FILE
