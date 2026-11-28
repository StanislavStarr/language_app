import pytest
from app.integrations.nlp.spacy_analyzer import SpacyTextAnalyzer
from app.modules.books.parsers.model import ParsedBook, ParsedChapter, ParsedParagraph
from app.modules.books.parsers.sentence_spans import with_sentence_spans


@pytest.fixture(scope="module")
def analyzer() -> SpacyTextAnalyzer:
    return SpacyTextAnalyzer()


async def test_every_paragraph_gets_start_end_pairs_that_cut_its_sentences(
    analyzer: SpacyTextAnalyzer,
) -> None:
    text = "Dr. Brown arrived early. The rain had stopped! Nobody noticed."
    book = ParsedBook(
        "T",
        "A",
        (ParsedChapter("One", (ParsedParagraph(text), ParsedParagraph("Single sentence."))),),
    )

    result = await with_sentence_spans(book, analyzer)

    spans = result.chapters[0].paragraphs[0].sentence_spans
    pairs = list(zip(spans[::2], spans[1::2], strict=True))
    assert [text[start:end] for start, end in pairs] == [
        "Dr. Brown arrived early.",
        "The rain had stopped!",
        "Nobody noticed.",
    ]
    second = result.chapters[0].paragraphs[1]
    assert second.sentence_spans == (0, len("Single sentence."))
    assert (result.title, result.author) == ("T", "A")


async def test_the_book_without_chapters_stays_empty(analyzer: SpacyTextAnalyzer) -> None:
    result = await with_sentence_spans(ParsedBook(None, None, ()), analyzer)

    assert result.chapters == ()
