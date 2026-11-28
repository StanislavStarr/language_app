import io
import zipfile

from app.modules.books.enums import BookErrorCode
from app.modules.books.parsers.constants import (
    MAX_ARCHIVE_ENTRIES,
    MAX_MEMBER_BYTES,
    MAX_UNCOMPRESSED_BYTES,
)
from app.modules.books.parsers.model import BookParseError
from app.modules.books.zip_errors import ZIP_READ_ERRORS


class ArchiveReader:
    def __init__(self, content: bytes) -> None:
        try:
            self._archive = zipfile.ZipFile(io.BytesIO(content))
        except ZIP_READ_ERRORS as error:
            raise BookParseError(BookErrorCode.CORRUPTED_FILE) from error
        entries = self._archive.infolist()
        if len(entries) > MAX_ARCHIVE_ENTRIES:
            raise BookParseError(BookErrorCode.TOO_LARGE)
        if sum(entry.file_size for entry in entries) > MAX_UNCOMPRESSED_BYTES:
            raise BookParseError(BookErrorCode.TOO_LARGE)
        self._remaining = MAX_UNCOMPRESSED_BYTES

    def read(self, path: str) -> bytes | None:
        allowed = min(MAX_MEMBER_BYTES, self._remaining)
        try:
            with self._archive.open(path) as member:
                data = member.read(allowed + 1)
        except KeyError:
            return None
        except ZIP_READ_ERRORS as error:
            raise BookParseError(BookErrorCode.CORRUPTED_FILE) from error
        if len(data) > allowed:
            raise BookParseError(BookErrorCode.TOO_LARGE)
        self._remaining -= len(data)
        return data
