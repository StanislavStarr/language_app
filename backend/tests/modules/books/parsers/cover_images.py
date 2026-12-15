import io

from PIL import Image


def image_bytes(
    size: tuple[int, int] = (800, 1200),
    image_format: str = "JPEG",
    mode: str = "RGB",
    color: tuple[int, ...] = (180, 60, 40),
) -> bytes:
    image = Image.new(mode, size, color)
    buffer = io.BytesIO()
    image.save(buffer, format=image_format)
    return buffer.getvalue()


def decoded(data: bytes) -> Image.Image:
    image = Image.open(io.BytesIO(data))
    image.load()
    return image


def exif_rotated_jpeg(size: tuple[int, int], orientation: int) -> bytes:
    image = Image.new("RGB", size, (20, 120, 200))
    exif = Image.Exif()
    exif[0x0112] = orientation
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", exif=exif)
    return buffer.getvalue()
