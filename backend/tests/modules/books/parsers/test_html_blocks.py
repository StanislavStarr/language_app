import time

import pytest
from app.modules.books.parsers.html_blocks import extract_blocks, extract_nav_links


def test_blocks_are_split_by_block_tags_and_headings_are_marked() -> None:
    blocks = extract_blocks("<h2>Title</h2><p>One <b>bold</b> word</p><div>Two<p>Three</p></div>")

    assert [(b.text, b.heading) for b in blocks] == [
        ("Title", True),
        ("One bold word", False),
        ("Two", False),
        ("Three", False),
    ]


def test_scripts_styles_head_and_nav_are_ignored() -> None:
    html = "<head><title>T</title></head><nav><p>Menu</p></nav><script>x</script><p>Text</p>"

    assert [b.text for b in extract_blocks(html)] == ["Text"]


def test_line_breaks_become_spaces_and_entities_are_decoded() -> None:
    blocks = extract_blocks("<p>a<br/>b&nbsp;&amp;&lt;</p>")

    assert [b.text for b in blocks] == ["a b &<"]


def test_broken_markup_does_not_raise() -> None:
    assert [b.text for b in extract_blocks("<p>unclosed <b>tag<p>next")] == ["unclosed tag", "next"]


def test_navigation_links_are_collected_only_inside_nav() -> None:
    html = '<a href="x.html">out</a><nav><ol><li><a href="c1.xhtml#a">One</a></li></ol></nav>'

    assert extract_nav_links(html) == [("c1.xhtml#a", "One")]


@pytest.mark.parametrize(
    "payload",
    ["<!--" * 1_000_000, "<a" * 1_000_000, "<![CDATA[" * 500_000, "<!" * 1_000_000],
    ids=["comments", "tags", "cdata", "declarations"],
)
def test_pathological_markup_is_parsed_in_linear_time(payload: str) -> None:
    started = time.monotonic()

    blocks = extract_blocks("<p>text</p>" + payload)

    assert time.monotonic() - started < 3
    assert blocks[0].text == "text"


def test_footnote_markers_and_new_block_tags_do_not_glue_words_together() -> None:
    blocks = extract_blocks(
        "<section>word<sup>1</sup></section><aside>Note</aside><td>a</td><td>b</td>"
    )

    assert [b.text for b in blocks] == ["word", "Note", "a", "b"]


def test_a_stray_angle_bracket_is_plain_text() -> None:
    assert [b.text for b in extract_blocks("<p>1 < 2 and 3 > 2</p>")] == ["1 < 2 and 3 > 2"]
