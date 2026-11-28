import codecs
import hashlib
import io
import zipfile
import zlib
from dataclasses import dataclass
from pathlib import PurePath

from charset_normalizer import from_bytes

from app.modules.books.constants import (
    EPUB_MIMETYPE,
    FB2_ROOT_TAG,
    MAX_TITLE_LENGTH,
    SIGNATURE_PROBE_BYTES,
    TEXT_SAMPLE_BYTES,
)
from app.modules.books.enums import BookFormat
from app.modules.books.exceptions import UnsupportedBookFormatError

EXTENSION_FORMATS = {".epub": BookFormat.EPUB, ".fb2": BookFormat.FB2, ".txt": BookFormat.TXT}
DEFAULT_TITLE = "Untitled"


@dataclass(frozen=True, slots=True)
class BookFile:
    filename: str
    content: bytes


ZIP_READ_ERRORS = (
    zipfile.BadZipFile,
    OSError,
    zlib.error,
    RuntimeError,
    NotImplementedError,
    EOFError,
)
UTF16_BOMS = (b"\xff\xfe", b"\xfe\xff")


def is_epub(content: bytes) -> bool:
    try:
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            if "mimetype" not in archive.namelist():
                return False
            with archive.open("mimetype") as member:
                return member.read(len(EPUB_MIMETYPE) + 1).strip() == EPUB_MIMETYPE
    except ZIP_READ_ERRORS:
        return False


def is_fb2(content: bytes) -> bool:
    return FB2_ROOT_TAG in content[:SIGNATURE_PROBE_BYTES].lower()


def is_text(content: bytes) -> bool:
    sample = content[:TEXT_SAMPLE_BYTES]
    if not sample.strip():
        return False
    if b"\x00" in sample and not sample.startswith(UTF16_BOMS):
        return False
    decoder = codecs.getincrementaldecoder("utf-8")()
    try:
        decoder.decode(sample, final=len(content) <= TEXT_SAMPLE_BYTES)
    except UnicodeDecodeError:
        return from_bytes(sample).best() is not None
    return True


SIGNATURE_CHECKS = {
    BookFormat.EPUB: is_epub,
    BookFormat.FB2: is_fb2,
    BookFormat.TXT: is_text,
}


@dataclass(frozen=True, slots=True)
class InspectedBook:
    book_format: BookFormat
    sha256: str


def inspect_book_file(file: BookFile) -> InspectedBook:
    book_format = detect_format(file)
    return InspectedBook(book_format, hashlib.sha256(file.content).hexdigest())


def detect_format(file: BookFile) -> BookFormat:
    book_format = EXTENSION_FORMATS.get(PurePath(file.filename).suffix.lower())
    if book_format is None or not SIGNATURE_CHECKS[book_format](file.content):
        raise UnsupportedBookFormatError
    return book_format


def title_from_filename(filename: str) -> str:
    stem = PurePath(filename).stem.strip()
    return (stem or DEFAULT_TITLE)[:MAX_TITLE_LENGTH]
