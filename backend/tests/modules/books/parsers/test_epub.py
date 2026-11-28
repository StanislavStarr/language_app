import io
import tracemalloc
import zipfile
from xml.sax.saxutils import escape

import pytest
from app.modules.books.enums import BookErrorCode
from app.modules.books.parsers.constants import MAX_ARCHIVE_ENTRIES, MAX_UNCOMPRESSED_BYTES
from app.modules.books.parsers.epub import parse_epub
from app.modules.books.parsers.model import BookParseError
from tests.modules.books.parsers.book_builders import (
    build_epub,
    english_paragraphs,
    xhtml,
    zip_files,
)

CHAPTERS = [
    ("The Arrival", english_paragraphs(3)),
    ("The Departure", english_paragraphs(2, offset=2)),
]


def error_code(content: bytes) -> BookErrorCode:
    with pytest.raises(BookParseError) as caught:
        parse_epub(content)
    return caught.value.code


def test_metadata_chapters_and_paragraphs_follow_the_spine() -> None:
    book = parse_epub(build_epub(CHAPTERS, metadata=("Tales", "Ann Writer")))

    assert (book.title, book.author) == ("Tales", "Ann Writer")
    assert [chapter.title for chapter in book.chapters] == ["The Arrival", "The Departure"]
    assert [len(chapter.paragraphs) for chapter in book.chapters] == [3, 2]
    assert book.chapters[0].paragraphs[0].text == english_paragraphs(3)[0]


def test_titles_come_from_the_navigation_document_when_there_is_no_ncx() -> None:
    book = parse_epub(build_epub(CHAPTERS, toc="nav"))

    assert [chapter.title for chapter in book.chapters] == ["The Arrival", "The Departure"]


def test_a_chapter_without_a_table_of_contents_takes_its_first_heading() -> None:
    book = parse_epub(build_epub(CHAPTERS, toc="none"))

    assert [chapter.title for chapter in book.chapters] == ["The Arrival", "The Departure"]
    assert book.chapters[0].paragraphs[0].text.startswith("It was a bright")


def test_a_chapter_without_any_title_gets_a_numbered_one() -> None:
    document = xhtml(None, ["A paragraph of text that has no heading before it at all."])

    book = parse_epub(build_epub([("x", [])], toc="none", documents={"chapter1.xhtml": document}))

    assert book.chapters[0].title == "Chapter 1"


def test_markup_noise_is_removed_and_text_is_normalised() -> None:
    document = (
        "<html><head><title>T</title><style>p{}</style></head><body>"
        "<script>alert(1)</script><nav>Contents</nav>"
        "<p>Café&nbsp;au&#173; lait &amp; cake,<br/>with   cream.</p><p>12</p><p>   </p>"
        "<div><p>Nested text</p></div></body></html>"
    )

    book = parse_epub(build_epub([("x", [])], toc="none", documents={"chapter1.xhtml": document}))

    assert [p.text for p in book.chapters[0].paragraphs] == [
        "Café au lait & cake, with cream.",
        "Nested text",
    ]


def test_files_that_are_not_html_are_skipped() -> None:
    content = build_epub(CHAPTERS, extra_files={"OEBPS/cover.jpg": b"\xff\xd8\xff"})

    assert len(parse_epub(content).chapters) == 2


def test_a_href_pointing_outside_the_archive_is_ignored() -> None:
    content = build_epub(CHAPTERS)
    broken = zip_files(
        {
            name: (
                data.replace(b'href="chapter2.xhtml"', b'href="../../etc/passwd"')
                if name.endswith(".opf")
                else data
            )
            for name, data in read_all(content).items()
        }
    )

    assert [chapter.title for chapter in parse_epub(broken).chapters] == ["The Arrival"]


def read_all(content: bytes) -> dict[str, bytes]:
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        return {name: archive.read(name) for name in archive.namelist()}


def test_a_book_without_content_has_no_chapters() -> None:
    assert parse_epub(build_epub([("Empty", [])])).chapters == ()


@pytest.mark.parametrize(
    "content",
    [
        b"not a zip at all",
        zip_files({"mimetype": b"application/epub+zip"}),
        zip_files(
            {
                "META-INF/container.xml": b"<container><rootfiles/></container>",
            }
        ),
        zip_files(
            {
                "META-INF/container.xml": (
                    b"<container><rootfiles>"
                    b'<rootfile full-path="missing.opf"/></rootfiles></container>'
                ),
            }
        ),
        zip_files({"META-INF/container.xml": b"<broken"}),
    ],
)
def test_a_damaged_package_is_reported_as_a_corrupted_file(content: bytes) -> None:
    assert error_code(content) == BookErrorCode.CORRUPTED_FILE


def test_an_epub_with_an_empty_spine_is_corrupted() -> None:
    content = build_epub(CHAPTERS)
    files = read_all(content)
    files["OEBPS/content.opf"] = files["OEBPS/content.opf"].replace(b"<itemref", b"<other")

    assert error_code(zip_files(files)) == BookErrorCode.CORRUPTED_FILE


def test_a_zip_bomb_is_refused_before_anything_is_decompressed() -> None:
    bomb = zip_files(
        {"mimetype": b"application/epub+zip", "big.txt": b"0" * (MAX_UNCOMPRESSED_BYTES + 1)}
    )

    assert len(bomb) < 200_000
    assert error_code(bomb) == BookErrorCode.TOO_LARGE


def test_an_archive_with_too_many_entries_is_refused() -> None:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for number in range(MAX_ARCHIVE_ENTRIES + 1):
            archive.writestr(f"f{number}", b"")

    assert error_code(buffer.getvalue()) == BookErrorCode.TOO_LARGE


XXE = (
    b'<?xml version="1.0"?><!DOCTYPE c [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>'
    b'<container><rootfiles><rootfile full-path="&xxe;"/></rootfiles></container>'
)


def test_an_external_entity_in_the_container_is_refused() -> None:
    files = read_all(build_epub(CHAPTERS))
    files["META-INF/container.xml"] = XXE

    assert error_code(zip_files(files)) == BookErrorCode.CORRUPTED_FILE


def test_an_entity_bomb_in_the_package_is_refused() -> None:
    files = read_all(build_epub(CHAPTERS))
    files["OEBPS/content.opf"] = (
        b'<?xml version="1.0"?><!DOCTYPE p [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;">]>'
        b"<package><metadata><title>&b;</title></metadata></package>"
    )

    assert error_code(zip_files(files)) == BookErrorCode.CORRUPTED_FILE


def patch_declared_sizes(content: bytes, size: int) -> bytes:
    data = bytearray(content)
    local = data.find(b"PK\x03\x04")
    central = data.find(b"PK\x01\x02")
    data[local + 22 : local + 26] = size.to_bytes(4, "little")
    data[central + 24 : central + 28] = size.to_bytes(4, "little")
    return bytes(data)


def test_a_zip_bomb_with_lying_headers_cannot_exhaust_memory() -> None:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("mimetype", b"0" * (MAX_UNCOMPRESSED_BYTES + 1))
    bomb = patch_declared_sizes(buffer.getvalue(), 10)

    tracemalloc.start()
    try:
        code = error_code(bomb)
        peak = tracemalloc.get_traced_memory()[1]
    finally:
        tracemalloc.stop()

    assert code in {BookErrorCode.TOO_LARGE, BookErrorCode.CORRUPTED_FILE}
    assert peak < 30 * 1024 * 1024


def test_a_member_larger_than_the_member_limit_is_refused() -> None:
    big = xhtml("x", ["word " * 2_200_000])
    content = build_epub([("x", [])], toc="none", documents={"chapter1.xhtml": big})

    assert error_code(content) == BookErrorCode.TOO_LARGE


def test_a_document_listed_twice_in_the_spine_is_read_once() -> None:
    files = read_all(build_epub(CHAPTERS))
    files["OEBPS/content.opf"] = files["OEBPS/content.opf"].replace(
        b'<itemref idref="c1"/>', b'<itemref idref="c1"/><itemref idref="c1"/>'
    )

    book = parse_epub(zip_files(files))

    assert [chapter.title for chapter in book.chapters] == ["The Arrival", "The Departure"]


def test_every_creator_is_listed_without_duplicates() -> None:
    files = read_all(build_epub(CHAPTERS))
    files["OEBPS/content.opf"] = files["OEBPS/content.opf"].replace(
        b"</metadata>",
        b"<dc:creator>Second Author</dc:creator><dc:creator>Jane Author</dc:creator></metadata>",
    )

    assert parse_epub(zip_files(files)).author == "Jane Author, Second Author"


def test_only_the_table_of_contents_navigation_names_the_chapters() -> None:
    files = read_all(build_epub(CHAPTERS, toc="nav"))
    files["OEBPS/nav.xhtml"] = (
        b'<html xmlns:epub="http://www.idpf.org/2007/ops"><body>'
        b'<nav epub:type="landmarks"><ol><li>'
        b'<a href="chapter1.xhtml">Start here</a></li></ol></nav>'
        b'<nav epub:type="toc"><ol><li><a href="chapter1.xhtml">The Arrival</a></li></ol></nav>'
        b"</body></html>"
    )

    book = parse_epub(zip_files(files))

    assert book.chapters[0].title == "The Arrival"


def test_a_document_in_latin_1_is_decoded() -> None:
    document = (
        "<html><body><h1>Café</h1><p>The café stayed open late into the night.</p></body></html>"
    )
    content = build_epub([("x", [])], toc="none", documents={"chapter1.xhtml": document})
    files = read_all(content)
    files["OEBPS/chapter1.xhtml"] = document.encode("latin-1")

    book = parse_epub(zip_files(files))

    assert book.chapters[0].paragraphs[0].text == "The café stayed open late into the night."


def test_a_single_document_with_chapter_paragraphs_is_split_into_chapters() -> None:
    first, second = english_paragraphs(3), english_paragraphs(2, offset=2)
    document = (
        "<html><body>"
        "<div><p>CHAPTER ONE</p></div><div><p>The empty house</p></div>"
        + "".join(f"<div><p>{text}</p></div><div><p> </p></div>" for text in first)
        + "<div><p>CHAPTER TWO</p></div>"
        + "".join(f"<div><p>{text}</p></div>" for text in second)
        + "</body></html>"
    )

    book = parse_epub(
        build_epub([("Start", [])], toc="none", documents={"chapter1.xhtml": document})
    )

    assert [chapter.title for chapter in book.chapters] == [
        "CHAPTER ONE. The empty house",
        "CHAPTER TWO",
    ]
    assert [len(chapter.paragraphs) for chapter in book.chapters] == [3, 2]


def test_a_single_document_without_chapter_paragraphs_stays_one_chapter() -> None:
    book = parse_epub(build_epub([("Only", english_paragraphs(4))], toc="none"))

    assert [chapter.title for chapter in book.chapters] == ["Only"]


def gutenberg_documents() -> dict[str, str]:
    body = english_paragraphs(3)
    header = (
        "<html><body><h2>The Project Gutenberg eBook of A Test</h2>"
        "<p>This eBook is for the use of anyone anywhere.</p>"
        "<p>*** START OF THE PROJECT GUTENBERG EBOOK A TEST ***</p>"
        "<h4>There are several editions of this ebook in the Project Gutenberg collection.</h4>"
        "<p>46</p><p>(Original First Edition Cover)</p>"
        "<h1>A TEST BOOK</h1>"
        "<h2>CHAPTER I.</h2><h4>The Beginning</h4>"
        + "".join(f"<p>{escape(text)}</p>" for text in body)
        + "<h2>CHAPTER II.</h2>"
        + "".join(f"<p>{escape(text)}</p>" for text in body)
        + "</body></html>"
    )
    footer = (
        "<html><body>"
        f"<p>{escape(body[0])}</p>"
        "<p>*** END OF THE PROJECT GUTENBERG EBOOK A TEST ***</p>"
        "<p>Updated editions will replace the previous one.</p></body></html>"
    )
    return {"chapter1.xhtml": header, "chapter2.xhtml": footer}


def test_the_gutenberg_header_footer_and_edition_note_are_removed() -> None:
    content = build_epub(
        [("x", []), ("y", [])],
        toc="none",
        metadata=("A Test", "Someone"),
        documents=gutenberg_documents(),
    )

    book = parse_epub(content)

    titles = [chapter.title for chapter in book.chapters]
    text = " ".join(p.text for c in book.chapters for p in c.paragraphs)
    assert titles == ["CHAPTER I. The Beginning", "CHAPTER II."]
    assert "Gutenberg" not in text
    assert "46" not in text.split()
    assert "Updated editions" not in text
    assert [len(chapter.paragraphs) for chapter in book.chapters] == [3, 4]


def test_a_document_that_continues_a_chapter_is_merged_into_it() -> None:
    documents = {
        "chapter1.xhtml": xhtml(None, english_paragraphs(2), heading="The Only Chapter"),
        "chapter2.xhtml": xhtml(None, english_paragraphs(2, offset=3)),
    }

    book = parse_epub(build_epub([("x", []), ("y", [])], toc="none", documents=documents))

    assert [chapter.title for chapter in book.chapters] == ["The Only Chapter"]
    assert len(book.chapters[0].paragraphs) == 4


def test_several_chapters_in_one_document_are_split_on_their_headings_without_captions() -> None:
    document = (
        "<html><body>"
        "<h2><span class='caption'>He rode a black horse.</span><br/><br/>CHAPTER III.</h2>"
        + "".join(f"<p>{escape(text)}</p>" for text in english_paragraphs(2))
        + "<h2>CHAPTER IV.</h2>"
        + "".join(f"<p>{escape(text)}</p>" for text in english_paragraphs(2, offset=2))
        + "</body></html>"
    )

    book = parse_epub(build_epub([("x", [])], toc="none", documents={"chapter1.xhtml": document}))

    assert [chapter.title for chapter in book.chapters] == ["CHAPTER III.", "CHAPTER IV."]
