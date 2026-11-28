from fastapi import UploadFile

from app.modules.books.book_file import BookFile
from app.modules.books.constants import MAX_BOOK_FILE_BYTES, UPLOAD_READ_CHUNK_BYTES
from app.modules.books.exceptions import FileTooLargeError


async def read_book_file(upload: UploadFile) -> BookFile:
    chunks: list[bytes] = []
    total = 0
    while chunk := await upload.read(UPLOAD_READ_CHUNK_BYTES):
        total += len(chunk)
        if total > MAX_BOOK_FILE_BYTES:
            raise FileTooLargeError(MAX_BOOK_FILE_BYTES)
        chunks.append(chunk)
    return BookFile(filename=upload.filename or "", content=b"".join(chunks))
