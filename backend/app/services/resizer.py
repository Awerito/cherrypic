from dataclasses import dataclass
from io import BytesIO

from PIL import Image, ImageOps

from app.services import watermark

# longest side, in pixels
PREVIEW_SIZE = 1600
THUMB_SIZE = 480
# the same two, for the versions a protected link shows
PROTECTED_PREVIEW_SIZE = 600
PROTECTED_THUMB_SIZE = 240


@dataclass
class Protected:
    """What a visitor of a protected link gets of a photo."""

    # black and white, watermarked WebP files
    thumb: BytesIO
    preview: BytesIO
    # the colours of the photo, as watermark.tint returns them
    tint: dict


@dataclass
class Derivatives:
    """Everything built from the original of a photo."""

    # WebP files for the grid and for the lightbox
    thumb: BytesIO
    preview: BytesIO
    protected: Protected
    # size of the original as it is meant to be viewed
    width: int
    height: int


def _fitted(image: Image.Image, size: int) -> Image.Image:
    """Return a copy of the image shrunk to fit size x size. Never enlarges."""
    copy = image.copy()
    copy.thumbnail((size, size))
    return copy


def _webp(image: Image.Image) -> BytesIO:
    encoded = BytesIO()
    image.save(encoded, "WEBP", quality=80)
    encoded.seek(0)
    return encoded


def _protected(image: Image.Image) -> Protected:
    preview = _fitted(image, PROTECTED_PREVIEW_SIZE)
    thumb = _fitted(preview, PROTECTED_THUMB_SIZE)
    return Protected(
        thumb=_webp(watermark.mark(thumb)),
        preview=_webp(watermark.mark(preview)),
        tint=watermark.tint(preview),
    )


def derivatives(source) -> Derivatives:
    """Build every derivative of an image file.

    Raises OSError when the file is not a readable image.
    """
    with Image.open(source) as image:
        # cameras store portrait shots sideways plus an EXIF rotation flag
        image = ImageOps.exif_transpose(image)
        width, height = image.size
        # largest first: each smaller one is cut from the one before
        preview = _fitted(image, PREVIEW_SIZE)
        thumb = _fitted(preview, THUMB_SIZE)
        return Derivatives(
            thumb=_webp(thumb),
            preview=_webp(preview),
            protected=_protected(preview),
            width=width,
            height=height,
        )


def protected(source) -> Protected:
    """Build only the protected derivatives of an image file."""
    with Image.open(source) as image:
        return _protected(ImageOps.exif_transpose(image))
