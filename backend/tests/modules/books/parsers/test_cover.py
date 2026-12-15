import warnings

from app.modules.books.enums import BookFormat
from app.modules.books.parsers.constants import COVER_MAX_HEIGHT, COVER_MAX_WIDTH
from app.modules.books.parsers.cover_image import make_cover
from app.modules.books.parsers.epub import parse_epub
from app.modules.books.parsers.fb2 import parse_fb2
from app.modules.books.parsers.parse_book import parse_book
from PIL import Image
from tests.modules.books.parsers.book_builders import (
    EpubCover,
    base64_of,
    build_epub,
    build_fb2,
    english_paragraphs,
)
from tests.modules.books.parsers.cover_images import decoded, exif_rotated_jpeg, image_bytes

CHAPTERS = [("One", english_paragraphs(8)), ("Two", english_paragraphs(8, 2))]


def test_a_large_jpeg_becomes_a_small_jpeg_inside_the_box() -> None:
    cover = make_cover(image_bytes((2400, 3600)))

    assert cover is not None
    picture = decoded(cover)
    assert picture.format == "JPEG"
    assert picture.width <= COVER_MAX_WIDTH
    assert picture.height <= COVER_MAX_HEIGHT
    assert len(cover) < 60 * 1024


def test_a_transparent_png_is_flattened_onto_white() -> None:
    cover = make_cover(image_bytes((600, 900), "PNG", "RGBA", (10, 20, 30, 0)))

    assert cover is not None
    picture = decoded(cover)
    assert picture.mode == "RGB"
    assert min(picture.tobytes()[:3]) > 240


def test_a_picture_turned_by_its_exif_orientation_is_stood_up() -> None:
    cover = make_cover(exif_rotated_jpeg((800, 400), orientation=6))

    assert cover is not None
    picture = decoded(cover)
    assert picture.height > picture.width


def test_a_small_picture_is_not_enlarged() -> None:
    cover = make_cover(image_bytes((100, 150)))

    assert cover is not None
    assert decoded(cover).size == (100, 150)


def test_other_picture_formats_are_refused() -> None:
    assert make_cover(image_bytes((200, 300), "GIF", "P", (1,))) is None
    assert make_cover(image_bytes((200, 300), "WEBP")) is None
    assert make_cover(b"<svg xmlns='http://www.w3.org/2000/svg'/>") is None


def test_damaged_or_missing_data_gives_no_cover() -> None:
    assert make_cover(None) is None
    assert make_cover(b"not an image") is None
    assert make_cover(image_bytes((600, 900))[:300]) is None


def test_a_picture_with_too_many_pixels_is_refused_without_decoding_it() -> None:
    assert make_cover(image_bytes((7000, 7000), "PNG")) is None


def test_a_picture_over_the_decompression_limit_is_refused_even_when_warnings_are_errors() -> None:
    huge = image_bytes((10_000, 10_000), "PNG", "1", (1,))
    previous = Image.MAX_IMAGE_PIXELS
    Image.MAX_IMAGE_PIXELS = 50_000_000
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error")
            assert make_cover(huge) is None
    finally:
        Image.MAX_IMAGE_PIXELS = previous


def test_a_source_that_is_too_large_is_refused() -> None:
    assert make_cover(b"\xff\xd8" + bytes(9 * 1024 * 1024)) is None


def test_an_epub_cover_declared_by_a_meta_tag_is_found() -> None:
    picture = image_bytes((300, 450))

    book = parse_epub(build_epub(CHAPTERS, cover=EpubCover(picture)))

    assert book.cover == picture


def test_an_epub_cover_declared_by_a_manifest_property_is_found() -> None:
    picture = image_bytes((300, 450), "PNG")

    book = parse_epub(build_epub(CHAPTERS, cover=EpubCover(picture, "properties", "image/png")))

    assert book.cover == picture


def test_an_epub_without_a_cover_has_none() -> None:
    assert parse_epub(build_epub(CHAPTERS)).cover is None


def test_an_epub_cover_with_an_unsupported_media_type_gives_no_picture() -> None:
    content = build_epub(CHAPTERS, cover=EpubCover(b"<svg/>", "meta", "image/svg+xml"))

    assert parse_book(content, BookFormat.EPUB).cover is None


def test_an_epub_cover_is_judged_by_its_bytes_not_by_the_declared_type() -> None:
    content = build_epub(CHAPTERS, cover=EpubCover(image_bytes((300, 450)), "meta", "image/jpg"))

    assert parse_book(content, BookFormat.EPUB).cover is not None


def test_a_broken_epub_cover_does_not_stop_the_book_from_loading() -> None:
    content = build_epub(CHAPTERS, cover=EpubCover(b"garbage"))

    book = parse_book(content, BookFormat.EPUB)

    assert book.cover is None
    assert book.paragraph_count == 16


def test_a_good_epub_cover_comes_out_of_parse_book_as_a_small_jpeg() -> None:
    content = build_epub(
        CHAPTERS, cover=EpubCover(image_bytes((1600, 2400), "PNG"), "meta", "image/png")
    )

    book = parse_book(content, BookFormat.EPUB)

    assert book.cover is not None
    assert decoded(book.cover).format == "JPEG"


def test_an_fb2_cover_is_read_from_its_binary_block() -> None:
    picture = image_bytes((300, 450))

    book = parse_fb2(build_fb2(CHAPTERS, cover=("image/jpeg", base64_of(picture))))

    assert book.cover == picture


def test_an_fb2_cover_with_broken_base64_is_ignored() -> None:
    book = parse_fb2(build_fb2(CHAPTERS, cover=("image/jpeg", "@@@not base64@@@")))

    assert book.cover is None


def test_an_fb2_cover_with_an_svg_body_gives_no_picture() -> None:
    content = build_fb2(CHAPTERS, cover=("image/svg+xml", base64_of(b"<svg/>")))

    assert parse_book(content, BookFormat.FB2).cover is None


def test_an_fb2_cover_declared_with_a_loose_type_is_still_read() -> None:
    picture = image_bytes((300, 450))

    content = build_fb2(CHAPTERS, cover=("image/jpg", base64_of(picture)))

    assert parse_book(content, BookFormat.FB2).cover is not None


def test_an_fb2_without_a_cover_has_none() -> None:
    assert parse_fb2(build_fb2(CHAPTERS)).cover is None


def test_a_text_book_has_no_cover() -> None:
    text = "Chapter 1\n\n" + "\n\n".join(english_paragraphs(10))

    assert parse_book(text.encode(), BookFormat.TXT).cover is None
