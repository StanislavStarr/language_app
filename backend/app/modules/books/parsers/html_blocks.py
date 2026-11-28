import re
from dataclasses import dataclass
from html.parser import HTMLParser

BLOCK_TAGS = frozenset(
    {
        "p",
        "div",
        "li",
        "blockquote",
        "pre",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "tr",
        "dd",
        "dt",
        "section",
        "aside",
        "figcaption",
        "td",
        "th",
        "article",
        "header",
        "footer",
    }
)
HEADING_TAGS = frozenset({"h1", "h2", "h3", "h4", "h5", "h6"})
SKIPPED_TAGS = frozenset({"script", "style", "head", "title", "nav", "sup"})


COMMENT = re.compile(r"<!--.*?(?:-->|\Z)", re.DOTALL)
STRAY_ANGLE = re.compile(r"<(?![A-Za-z/!?][^<>]*>)")


def sanitize_html(html: str) -> str:
    return STRAY_ANGLE.sub("&lt;", COMMENT.sub(" ", html))


@dataclass(frozen=True, slots=True)
class Block:
    text: str
    heading: bool
    level: int = 0


class BlockExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.blocks: list[Block] = []
        self._chunks: list[str] = []
        self._heading_depth = 0
        self._heading_level = 0
        self._skip_depth = 0

    def handle_starttag(self, tag: str, _attrs: list[tuple[str, str | None]]) -> None:
        if tag in SKIPPED_TAGS:
            self._skip_depth += 1
        if tag in BLOCK_TAGS:
            self._flush()
            if tag in HEADING_TAGS:
                self._heading_depth += 1
                self._heading_level = int(tag[1])
        elif tag == "br":
            self._chunks.append(" ")

    def handle_endtag(self, tag: str) -> None:
        if tag in SKIPPED_TAGS and self._skip_depth:
            self._skip_depth -= 1
        if tag in BLOCK_TAGS:
            self._flush()
            if tag in HEADING_TAGS and self._heading_depth:
                self._heading_depth -= 1

    def handle_data(self, data: str) -> None:
        if not self._skip_depth:
            self._chunks.append(data)

    def close(self) -> None:
        super().close()
        self._flush()

    def _flush(self) -> None:
        text = " ".join("".join(self._chunks).split())
        self._chunks = []
        if text:
            heading = self._heading_depth > 0
            self.blocks.append(Block(text, heading, self._heading_level if heading else 0))


def extract_blocks(html: str) -> list[Block]:
    extractor = BlockExtractor()
    extractor.feed(sanitize_html(html))
    extractor.close()
    return extractor.blocks


@dataclass(slots=True)
class NavSection:
    is_toc: bool
    links: list[tuple[str, str]]


class AnchorCollector(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.sections: list[NavSection] = []
        self._current: NavSection | None = None
        self._href: str | None = None
        self._text: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        if tag == "nav":
            self._current = NavSection("toc" in (values.get("epub:type") or "").split(), [])
            self.sections.append(self._current)
        elif tag == "a" and self._current is not None:
            self._href = values.get("href")
            self._text = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "nav":
            self._current = None
        elif tag == "a" and self._href is not None and self._current is not None:
            title = " ".join("".join(self._text).split())
            if title:
                self._current.links.append((self._href, title))
            self._href = None

    def handle_data(self, data: str) -> None:
        if self._href is not None:
            self._text.append(data)


def extract_nav_links(html: str) -> list[tuple[str, str]]:
    collector = AnchorCollector()
    collector.feed(sanitize_html(html))
    collector.close()
    toc = next((section for section in collector.sections if section.is_toc), None)
    chosen = toc or (collector.sections[0] if collector.sections else None)
    return chosen.links if chosen else []
