import posixpath
import re

from charset_normalizer import from_bytes

from app.modules.books.enums import BookErrorCode
from app.modules.books.parsers.archive_reader import ArchiveReader
from app.modules.books.parsers.chapter_headings import (
    clean_heading_text,
    has_chapter_headings,
    join_title,
    split_by_headings,
)
from app.modules.books.parsers.constants import (
    DEFAULT_CHAPTER_TITLE,
    FIRST_CHAPTER_TITLE,
    MAX_CHAPTER_HEADING_LEVEL,
    MIN_HEADED_CHAPTERS,
)
from app.modules.books.parsers.epub_package import (
    Package,
    ncx_titles,
    parse_package,
    resolve_path,
    rootfile_path,
)
from app.modules.books.parsers.gutenberg_frame import trim_to_book
from app.modules.books.parsers.html_blocks import Block, extract_blocks, extract_nav_links
from app.modules.books.parsers.model import BookParseError, ParsedBook, ParsedChapter
from app.modules.books.parsers.text_normalizer import normalize_text, to_paragraphs

CONTAINER_PATH = "META-INF/container.xml"
HTML_TYPES = frozenset({"application/xhtml+xml", "text/html"})
NCX_TYPE = "application/x-dtbncx+xml"
BOILERPLATE_TITLE = re.compile(r"project gutenberg", re.IGNORECASE)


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


def boundary_indexes(blocks: list[Block]) -> list[int]:
    levels = [block.level for block in blocks if block.heading]
    if not levels:
        return []
    deepest = max(min(levels), MAX_CHAPTER_HEADING_LEVEL)
    return [i for i, block in enumerate(blocks) if block.heading and block.level <= deepest]


def split_on_headings(blocks: list[Block], boundaries: list[int]) -> list[tuple[str, list[str]]]:
    sections: list[tuple[str, list[str]]] = []
    for position, start in enumerate(boundaries):
        stop = boundaries[position + 1] if position + 1 < len(boundaries) else len(blocks)
        title = clean_heading_text(blocks[start].text)
        cursor = start + 1
        while cursor < stop and blocks[cursor].heading:
            title = join_title(title, clean_heading_text(blocks[cursor].text))
            cursor += 1
        sections.append((title, [block.text for block in blocks[cursor:stop]]))
    return sections


def chapters_from_blocks(blocks: list[Block], toc_title: str | None) -> list[ParsedChapter]:
    boundaries = boundary_indexes(blocks)
    if len(boundaries) >= MIN_HEADED_CHAPTERS:
        lead = [block.text for block in blocks[: boundaries[0]]]
        sections = split_on_headings(blocks, boundaries)
        if lead:
            sections.insert(0, ("", lead))
    else:
        heading = blocks[0].text if blocks and blocks[0].heading else None
        texts = [block.text for block in (blocks[1:] if heading else blocks)]
        document_title = toc_title or heading
        sections = split_by_headings(texts)
        if not has_chapter_headings(sections):
            sections = [(document_title or "", texts)]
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


def spine_documents(
    reader: ArchiveReader, package: Package
) -> list[tuple[str | None, list[Block]]]:
    titles = toc_titles(reader, package)
    documents: list[tuple[str | None, list[Block]]] = []
    for item_id in dict.fromkeys(package.spine):
        item = package.manifest.get(item_id)
        path = resolve_path(package.base, item.href) if item else None
        if item is None or path is None or item.media_type not in HTML_TYPES:
            continue
        data = reader.read(path)
        if data is not None:
            documents.append((titles.get(path), extract_blocks(decode_document(data))))
    return documents


def usable_toc_title(title: str | None) -> str | None:
    if title is None or BOILERPLATE_TITLE.search(title):
        return None
    return title


def add_document(
    chapters: list[ParsedChapter], found: list[ParsedChapter], opening_title: str | None
) -> None:
    for chapter in found:
        if chapter.title:
            chapters.append(chapter)
        elif chapters:
            previous = chapters[-1]
            chapters[-1] = ParsedChapter(previous.title, previous.paragraphs + chapter.paragraphs)
        else:
            title = opening_title or f"{DEFAULT_CHAPTER_TITLE} 1"
            chapters.append(ParsedChapter(title, chapter.paragraphs))


def read_cover(reader: ArchiveReader, package: Package) -> bytes | None:
    item = package.manifest.get(package.cover_id or "")
    path = resolve_path(package.base, item.href) if item else None
    if path is None:
        return None
    try:
        return reader.read(path)
    except BookParseError:
        return None


def epub_cover(content: bytes) -> bytes | None:
    reader = ArchiveReader(content)
    return read_cover(reader, read_package(reader))


def parse_epub(content: bytes) -> ParsedBook:
    reader = ArchiveReader(content)
    package = read_package(reader)
    documents = spine_documents(reader, package)
    trimmed = trim_to_book([blocks for _, blocks in documents])
    chapters: list[ParsedChapter] = []
    for (toc_title, _), blocks in zip(documents, trimmed, strict=True):
        title = usable_toc_title(toc_title)
        add_document(chapters, chapters_from_blocks(blocks, title), title)
    return ParsedBook(package.title, package.author, tuple(chapters), read_cover(reader, package))
