import posixpath
from dataclasses import dataclass
from urllib.parse import unquote, urldefrag
from xml.etree.ElementTree import Element

from app.modules.books.enums import BookErrorCode
from app.modules.books.parsers.model import BookParseError
from app.modules.books.parsers.text_normalizer import normalize_text
from app.modules.books.parsers.xml_utils import descendants, parse_xml


@dataclass(frozen=True, slots=True)
class ManifestItem:
    href: str
    media_type: str
    properties: frozenset[str]


@dataclass(frozen=True, slots=True)
class Package:
    base: str
    title: str | None
    author: str | None
    manifest: dict[str, ManifestItem]
    spine: tuple[str, ...]
    toc_id: str | None
    cover_id: str | None


def resolve_path(base: str, href: str) -> str | None:
    path = posixpath.normpath(posixpath.join(base, unquote(urldefrag(href)[0])))
    if path == ".." or path.startswith(("../", "/")) or path == ".":
        return None
    return path


def rootfile_path(container_xml: bytes) -> str:
    for rootfile in descendants(parse_xml(container_xml), "rootfile"):
        path = rootfile.get("full-path")
        if path:
            return path
    raise BookParseError(BookErrorCode.CORRUPTED_FILE)


def first_descendant_text(root: Element, name: str) -> str | None:
    for node in descendants(root, name):
        text = normalize_text("".join(node.itertext()))
        if text:
            return text
    return None


def creators(root: Element) -> str | None:
    names = [
        text
        for node in descendants(root, "creator")
        if (text := normalize_text("".join(node.itertext())))
    ]
    return ", ".join(dict.fromkeys(names)) or None


def parse_package(opf_xml: bytes, opf_path: str) -> Package:
    root = parse_xml(opf_xml)
    manifest = {
        item.get("id", ""): ManifestItem(
            item.get("href", ""),
            item.get("media-type", ""),
            frozenset((item.get("properties") or "").split()),
        )
        for item in descendants(root, "item")
        if item.get("id")
    }
    spine_nodes = descendants(root, "spine")
    spine = tuple(
        ref.get("idref", "") for node in spine_nodes for ref in descendants(node, "itemref")
    )
    return Package(
        base=posixpath.dirname(opf_path),
        title=first_descendant_text(root, "title"),
        author=creators(root),
        manifest=manifest,
        spine=spine,
        toc_id=spine_nodes[0].get("toc") if spine_nodes else None,
        cover_id=cover_item_id(root, manifest),
    )


def cover_item_id(root: Element, manifest: dict[str, ManifestItem]) -> str | None:
    for item_id, item in manifest.items():
        if "cover-image" in item.properties:
            return item_id
    for node in descendants(root, "meta"):
        if node.get("name") == "cover" and node.get("content") in manifest:
            return node.get("content")
    return None


def ncx_titles(ncx_xml: bytes, base: str) -> dict[str, str]:
    titles: dict[str, str] = {}
    for point in descendants(parse_xml(ncx_xml), "navPoint"):
        labels = descendants(point, "text")
        contents = descendants(point, "content")
        if not labels or not contents:
            continue
        path = resolve_path(base, contents[0].get("src", ""))
        title = normalize_text("".join(labels[0].itertext()))
        if path and title:
            titles.setdefault(path, title)
    return titles
