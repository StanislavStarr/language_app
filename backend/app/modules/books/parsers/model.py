from dataclasses import dataclass

from app.modules.books.enums import BookErrorCode


class BookParseError(Exception):
    def __init__(self, code: BookErrorCode) -> None:
        super().__init__(code.value)
        self.code = code


@dataclass(frozen=True, slots=True)
class ParsedParagraph:
    text: str
    sentence_spans: tuple[int, ...] = ()


@dataclass(frozen=True, slots=True)
class ParsedChapter:
    title: str
    paragraphs: tuple[ParsedParagraph, ...]


@dataclass(frozen=True, slots=True)
class ParsedBook:
    title: str | None
    author: str | None
    chapters: tuple[ParsedChapter, ...]
    cover: bytes | None = None

    @property
    def paragraph_count(self) -> int:
        return sum(len(chapter.paragraphs) for chapter in self.chapters)

    @property
    def word_count(self) -> int:
        return sum(
            len(paragraph.text.split())
            for chapter in self.chapters
            for paragraph in chapter.paragraphs
        )
