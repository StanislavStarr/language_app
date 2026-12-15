from dataclasses import replace

from app.integrations.nlp.provider import TextAnalyzer
from app.modules.books.parsers.model import ParsedBook, ParsedChapter, ParsedParagraph


async def with_sentence_spans(book: ParsedBook, analyzer: TextAnalyzer) -> ParsedBook:
    chapters: list[ParsedChapter] = []
    for chapter in book.chapters:
        paragraphs: list[ParsedParagraph] = []
        for paragraph in chapter.paragraphs:
            spans = await analyzer.split_sentences(paragraph.text)
            flat = tuple(bound for span in spans for bound in (span.start, span.end))
            paragraphs.append(ParsedParagraph(paragraph.text, flat))
        chapters.append(ParsedChapter(chapter.title, tuple(paragraphs)))
    return replace(book, chapters=tuple(chapters))
