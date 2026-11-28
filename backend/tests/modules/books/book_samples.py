import io
import zipfile
from uuid import UUID

from app.modules.books.enums import BookFormat, BookStatus
from app.modules.books.models import Book
from httpx import AsyncClient, Response
from sqlalchemy.ext.asyncio import AsyncSession
from tests.factories import bearer, sign_in_new_device

BOOKS_URL = "/api/v1/books"
FB2 = b'<?xml version="1.0" encoding="utf-8"?><FictionBook><body><p>Hi</p></body></FictionBook>'
TXT = b"Chapter 1\n\nIt was a bright cold day in April.\n"


def epub_bytes(mimetype: bytes | None = b"application/epub+zip", extra: str = "") -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        if mimetype is not None:
            archive.writestr("mimetype", mimetype, compress_type=zipfile.ZIP_STORED)
        archive.writestr("META-INF/container.xml", "<container/>" + extra)
    return buffer.getvalue()


def corrupt_deflate_epub() -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr(
            "mimetype", b"application/epub+zip" * 20, compress_type=zipfile.ZIP_DEFLATED
        )
    data = bytearray(buffer.getvalue())
    start = data.index(b"mimetype") + len("mimetype")
    for offset in range(start, start + 12):
        data[offset] ^= 0xFF
    return bytes(data)


def encrypted_epub() -> bytes:
    data = bytearray(epub_bytes())
    for signature, flag_offset in ((b"PK\x03\x04", 6), (b"PK\x01\x02", 8)):
        position = data.find(signature)
        data[position + flag_offset] |= 0x01
    return bytes(data)


async def upload(
    client: AsyncClient, headers: dict[str, str], name: str, content: bytes
) -> Response:
    return await client.post(
        BOOKS_URL, files={"file": (name, content, "application/octet-stream")}, headers=headers
    )


async def new_headers(client: AsyncClient) -> dict[str, str]:
    return bearer(await sign_in_new_device(client))


async def create_demo_book(session: AsyncSession, title: str = "Demo", paragraphs: int = 0) -> Book:
    book = Book(
        owner_user_id=None,
        title=title,
        format=BookFormat.EPUB,
        status=BookStatus.READY,
        file_sha256=f"demo-{title}".ljust(64, "0")[:64],
        paragraph_count=paragraphs,
    )
    session.add(book)
    await session.flush()
    return book


def as_uuid(value: str) -> UUID:
    return UUID(value)
