import posixpath

from charset_normalizer import from_bytes

from app.modules.books.enums import BookErrorCode
from app.modules.books.parsers.archive_reader import ArchiveReader
from app.modules.books.parsers.chapter_headings import has_chapter_headings, split_by_headings
from app.modules.books.parsers.constants import DEFAULT_CHAPTER_TITLE, FIRST_CHAPTER_TITLE
from app.modules.books.parsers.epub_package import (
    Package,
    ncx_titles,
    parse_package,
    resolve_path,
    rootfile_path,
)
from app.modules.books.parsers.html_blocks import extract_blocks, extract_nav_links
from app.modules.books.parsers.model import BookParseError, ParsedBook, ParsedChapter
from app.modules.books.parsers.text_normalizer import normalize_text, to_paragraphs

CONTAINER_PATH = "META-INF/container.xml"
HTML_TYPES = frozenset({"application/xhtml+xml", "text/html"})
NCX_TYPE = "application/x-dtbncx+xml"


def decode_document(data: bytes) -> str:
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError:
        detected = from_bytes(data).best()
        return str(detected) if detected is not None else data.decode("utf-8", "replace")


def toc_titles(reader: ArchiveReader, package: Package) -> dict[str, str]:
    titles: dict[str, str] = {}
    for item_id, item in package.manifest.items():
        path = resolve_path(package.base, item.href)
        if path is None:
            continue
        is_ncx = item.media_type == NCX_TYPE or item_id == package.toc_id
        if not is_ncx and "nav" not in item.properties:
            continue
        data = reader.read(path)
        if data is None:
            continue
        if is_ncx:
            titles.update(ncx_titles(data, posixpath.dirname(path)))
            continue
        for href, title in extract_nav_links(decode_document(data)):
            target = resolve_path(posixpath.dirname(path), href)
            if target:
                titles.setdefault(target, normalize_text(title))
    return titles


def chapters_from_document(
    html: str, toc_title: str | None, first_index: int
) -> list[ParsedChapter]:
    blocks = extract_blocks(html)
    heading = blocks[0].text if blocks and blocks[0].heading else None
    texts = [block.text for block in (blocks[1:] if heading else blocks)]
    document_title = toc_title or heading
    sections = split_by_headings(texts)
    if not has_chapter_headings(sections):
        sections = [(document_title or f"{DEFAULT_CHAPTER_TITLE} {first_index}", texts)]
    elif sections[0][0] == FIRST_CHAPTER_TITLE and document_title:
        sections[0] = (document_title, sections[0][1])
    return [
        ParsedChapter(title, tuple(paragraphs))
        for title, section_texts in sections
        if (paragraphs := to_paragraphs(section_texts))
    ]


def read_package(reader: ArchiveReader) -> Package:
    container = reader.read(CONTAINER_PATH)
    if container is None:
        raise BookParseError(BookErrorCode.CORRUPTED_FILE)
    opf_path = rootfile_path(container)
    opf = reader.read(opf_path)
    if opf is None:
        raise BookParseError(BookErrorCode.CORRUPTED_FILE)
    package = parse_package(opf, opf_path)
    if not package.spine:
        raise BookParseError(BookErrorCode.CORRUPTED_FILE)
    return package


def parse_epub(content: bytes) -> ParsedBook:
    reader = ArchiveReader(content)
    package = read_package(reader)
    titles = toc_titles(reader, package)
    chapters: list[ParsedChapter] = []
    for item_id in dict.fromkeys(package.spine):
        item = package.manifest.get(item_id)
        path = resolve_path(package.base, item.href) if item else None
        if item is None or path is None or item.media_type not in HTML_TYPES:
            continue
        data = reader.read(path)
        if data is None:
            continue
        chapters.extend(
            chapters_from_document(decode_document(data), titles.get(path), len(chapters) + 1)
        )
    return ParsedBook(package.title, package.author, tuple(chapters))
