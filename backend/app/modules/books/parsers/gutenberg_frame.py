import re

from app.modules.books.parsers.html_blocks import Block

START_MARKER = re.compile(r"^\*{3}\s*START OF (?:THE|THIS) PROJECT GUTENBERG", re.IGNORECASE)
END_MARKER = re.compile(r"^\*{3}\s*END OF (?:THE|THIS) PROJECT GUTENBERG", re.IGNORECASE)


EDITION_NOTE = re.compile(r"^There are several editions of this ebook in the Project Gutenberg")
NOTE_LINE = re.compile(r"^(?:\d+|\(.*\))$")
FRONT_MATTER_TITLES = frozenset(
    {"contents", "table of contents", "illustrations", "list of illustrations", "title page"}
)


def is_front_matter_title(title: str) -> bool:
    return title.strip().rstrip(".:").strip().lower() in FRONT_MATTER_TITLES


def drop_edition_note(blocks: list[Block]) -> list[Block]:
    kept: list[Block] = []
    in_note = False
    for block in blocks:
        if EDITION_NOTE.match(block.text):
            in_note = True
            continue
        if in_note and NOTE_LINE.match(block.text):
            continue
        in_note = False
        kept.append(block)
    return kept


def trim_to_book(documents: list[list[Block]]) -> list[list[Block]]:
    flat = [(index, block) for index, blocks in enumerate(documents) for block in blocks]
    start = next((i for i, (_, block) in enumerate(flat) if START_MARKER.match(block.text)), None)
    begin = 0 if start is None else start + 1
    end = next(
        (i for i, (_, block) in enumerate(flat) if i >= begin and END_MARKER.match(block.text)),
        len(flat),
    )
    kept: list[list[Block]] = [[] for _ in documents]
    for index, block in flat[begin:end]:
        kept[index].append(block)
    return [drop_edition_note(blocks) for blocks in kept]
