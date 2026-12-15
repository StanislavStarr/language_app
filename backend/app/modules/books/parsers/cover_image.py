import io
import warnings

from PIL import Image, ImageOps, UnidentifiedImageError

from app.modules.books.constants import COVER_FORMAT
from app.modules.books.parsers.constants import (
    COVER_BOX,
    COVER_FORMATS,
    COVER_JPEG_QUALITY,
    MAX_COVER_SOURCE_BYTES,
    MAX_COVER_SOURCE_PIXELS,
)

IMAGE_ERRORS = (OSError, ValueError, UnidentifiedImageError, Image.DecompressionBombError)
BACKGROUND = (255, 255, 255, 255)


def flattened(image: Image.Image) -> Image.Image:
    if image.mode in {"RGB", "L"}:
        return image.convert("RGB")
    rgba = image.convert("RGBA")
    page = Image.new("RGBA", rgba.size, BACKGROUND)
    return Image.alpha_composite(page, rgba).convert("RGB")


def make_cover(source: bytes | None) -> bytes | None:
    if source is None or len(source) > MAX_COVER_SOURCE_BYTES:
        return None
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(source), formats=list(COVER_FORMATS)) as image:
                width, height = image.size
                if width < 1 or height < 1 or width * height > MAX_COVER_SOURCE_PIXELS:
                    return None
                image.draft("RGB", COVER_BOX)
                upright = ImageOps.exif_transpose(image)
                flat = flattened(upright)
        flat.thumbnail(COVER_BOX, Image.Resampling.LANCZOS)
        output = io.BytesIO()
        flat.save(output, format=COVER_FORMAT, quality=COVER_JPEG_QUALITY, optimize=True)
    except (*IMAGE_ERRORS, Image.DecompressionBombWarning):
        return None
    return output.getvalue()
