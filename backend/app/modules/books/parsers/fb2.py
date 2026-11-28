from xml.etree.ElementTree import Element

from app.modules.books.enums import BookErrorCode
from app.modules.books.parsers.constants import DEFAULT_CHAPTER_TITLE, MAX_XML_DEPTH
from app.modules.books.parsers.model import BookParseError, ParsedBook, ParsedChapter
from app.modules.books.parsers.text_normalizer import normalize_text, to_paragraphs
from app.modules.books.parsers.xml_utils import local_name, parse_xml

TEXT_TAGS = frozenset({"p", "v", "text-author", "subtitle"})
CONTAINER_TAGS = frozenset({"epigraph", "cite", "poem", "stanza", "annotation", "section"})
SKIPPED_BODY_NAME = "notes"


def children_named(element: Element, name: str) -> list[Element]:
    return [child for child in element if local_name(child) == name]


def first_text(element: Element, path: list[str]) -> str | None:
    current: Element | None = element
    for name in path:
        found = children_named(current, name) if current is not None else []
        current = found[0] if found else None
    if current is None:
        return None
    text = normalize_text("".join(current.itertext()))
    return text or None


def author_name(root: Element) -> str | None:
    for info in children_named(root, "description"):
        for title_info in children_named(info, "title-info"):
            for author in children_named(title_info, "author"):
                names = ("first-name", "middle-name", "last-name")
                parts = [first_text(author, [name]) for name in names]
                joined = " ".join(part for part in parts if part)
                if joined:
                    return joined
    return None


def book_title(root: Element) -> str | None:
    for info in children_named(root, "description"):
        return first_text(info, ["title-info", "book-title"])
    return None


def collect_texts(section: Element) -> list[str]:
    texts: list[str] = []
    stack = [(iter(section), 1, True)]
    while stack:
        children, depth, top = stack[-1]
        child = next(children, None)
        if child is None:
            stack.pop()
            continue
        name = local_name(child)
        if name in TEXT_TAGS:
            texts.append("".join(child.itertext()))
        elif name == "title" and not top:
            texts.append(" ".join("".join(part.itertext()) for part in child))
        elif name in CONTAINER_TAGS:
            if depth >= MAX_XML_DEPTH:
                raise BookParseError(BookErrorCode.CORRUPTED_FILE)
            stack.append((iter(child), depth + 1, False))
    return texts


def chapter_of(section: Element, index: int) -> ParsedChapter | None:
    titles = children_named(section, "title")
    title = normalize_text(" ".join(titles[0].itertext())) if titles else ""
    paragraphs = to_paragraphs(collect_texts(section))
    if not paragraphs:
        return None
    return ParsedChapter(title or f"{DEFAULT_CHAPTER_TITLE} {index}", tuple(paragraphs))


def parse_fb2(content: bytes) -> ParsedBook:
    root = parse_xml(content)
    chapters: list[ParsedChapter] = []
    for body in children_named(root, "body"):
        if body.get("name") == SKIPPED_BODY_NAME:
            continue
        sections = children_named(body, "section")
        for section in sections or [body]:
            chapter = chapter_of(section, len(chapters) + 1)
            if chapter is not None:
                chapters.append(chapter)
    return ParsedBook(book_title(root), author_name(root), tuple(chapters))
