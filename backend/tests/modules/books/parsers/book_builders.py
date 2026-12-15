import base64
import io
import zipfile
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal
from xml.sax.saxutils import escape

SENTENCES = (
    "It was a bright cold day in April, and the clocks were striking thirteen.",
    "She had never seen anything like it in all of her life, and she did not know what to do.",
    "They walked along the river until the sun went down behind the hills.",
    "He said that there was nothing more that could be done for the old man.",
    "When the rain stopped, the children ran out into the garden to look for the cat.",
    "The letter had been written by someone who knew them very well indeed.",
)


def english_paragraphs(count: int, offset: int = 0) -> list[str]:
    return [
        " ".join(SENTENCES[(offset + index + shift) % len(SENTENCES)] for shift in range(3))
        for index in range(count)
    ]


Chapter = tuple[str, Sequence[str]]


def xhtml(title: str | None, paragraphs: Sequence[str], heading: str | None = None) -> str:
    head = f"<h1>{escape(heading)}</h1>" if heading else ""
    body = "".join(f"<p>{escape(text)}</p>" for text in paragraphs)
    return (
        '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>'
        f"{escape(title or '')}</title></head><body>{head}{body}</body></html>"
    )


@dataclass(frozen=True, slots=True)
class EpubCover:
    data: bytes
    declared: Literal["meta", "properties"] = "meta"
    media_type: str = "image/jpeg"


def build_epub(  # noqa: PLR0913
    chapters: Sequence[Chapter],
    *,
    metadata: tuple[str, str] = ("A Test Book", "Jane Author"),
    toc: str = "ncx",
    documents: dict[str, str] | None = None,
    extra_files: dict[str, bytes] | None = None,
    cover: EpubCover | None = None,
) -> bytes:
    title, author = metadata
    manifest = []
    spine = []
    nav_points = []
    nav_items = []
    files: dict[str, bytes] = {}
    for index, (chapter_title, paragraphs) in enumerate(chapters, start=1):
        name = f"chapter{index}.xhtml"
        html = (documents or {}).get(name) or xhtml(
            chapter_title, paragraphs, heading=chapter_title
        )
        files[f"OEBPS/{name}"] = html.encode()
        manifest.append(f'<item id="c{index}" href="{name}" media-type="application/xhtml+xml"/>')
        spine.append(f'<itemref idref="c{index}"/>')
        nav_points.append(
            f'<navPoint id="n{index}"><navLabel><text>{escape(chapter_title)}</text></navLabel>'
            f'<content src="{name}"/></navPoint>'
        )
        nav_items.append(f'<li><a href="{name}">{escape(chapter_title)}</a></li>')
    cover_meta = ""
    if cover is not None:
        files["OEBPS/cover.img"] = cover.data
        properties = ' properties="cover-image"' if cover.declared == "properties" else ""
        manifest.append(
            f'<item id="cover-img" href="cover.img" media-type="{cover.media_type}"{properties}/>'
        )
        if cover.declared == "meta":
            cover_meta = '<meta name="cover" content="cover-img"/>'
    spine_attr = ""
    if toc == "ncx":
        manifest.append('<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>')
        files["OEBPS/toc.ncx"] = (
            '<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/"><navMap>'
            + "".join(nav_points)
            + "</navMap></ncx>"
        ).encode()
        spine_attr = ' toc="ncx"'
    elif toc == "nav":
        manifest.append(
            '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>'
        )
        files["OEBPS/nav.xhtml"] = (
            '<html xmlns="http://www.w3.org/1999/xhtml"><body><nav><ol>'
            + "".join(nav_items)
            + "</ol></nav></body></html>"
        ).encode()
    opf = (
        '<package xmlns="http://www.idpf.org/2007/opf" version="3.0">'
        '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">'
        f"<dc:title>{escape(title)}</dc:title><dc:creator>{escape(author)}</dc:creator>{cover_meta}"
        "</metadata>"
        f"<manifest>{''.join(manifest)}</manifest><spine{spine_attr}>{''.join(spine)}</spine></package>"
    )
    return zip_files(
        {
            "mimetype": b"application/epub+zip",
            "META-INF/container.xml": (
                b'<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles>'
                b'<rootfile full-path="OEBPS/content.opf" '
                b'media-type="application/oebps-package+xml"/></rootfiles></container>'
            ),
            "OEBPS/content.opf": opf.encode(),
            **files,
            **(extra_files or {}),
        }
    )


def zip_files(files: dict[str, bytes]) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, data in files.items():
            archive.writestr(name, data)
    return buffer.getvalue()


def build_fb2(  # noqa: PLR0913
    sections: Sequence[Chapter],
    *,
    title: str = "A Test Book",
    first_name: str = "Jane",
    last_name: str = "Author",
    extra_bodies: str = "",
    cover: tuple[str, str] | None = None,
) -> bytes:
    body = "".join(
        f"<section><title><p>{escape(name)}</p></title>"
        + "".join(f"<p>{escape(text)}</p>" for text in paragraphs)
        + "</section>"
        for name, paragraphs in sections
    )
    coverpage = '<coverpage><image xlink:href="#cover.jpg"/></coverpage>' if cover else ""
    binary = (
        f'<binary id="cover.jpg" content-type="{cover[0]}">{cover[1]}</binary>' if cover else ""
    )
    return (
        '<?xml version="1.0" encoding="utf-8"?>'
        '<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" '
        'xmlns:xlink="http://www.w3.org/1999/xlink"><description><title-info>'
        f"<author><first-name>{first_name}</first-name><last-name>{last_name}</last-name></author>"
        f"<book-title>{escape(title)}</book-title>{coverpage}</title-info></description>"
        f"<body>{body}</body>{extra_bodies}{binary}</FictionBook>"
    ).encode()


def base64_of(data: bytes) -> str:
    return base64.b64encode(data).decode()
