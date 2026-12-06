from io import BytesIO

from PIL import Image, ImageOps

# longest side, in pixels
PREVIEW_SIZE = 1600
THUMB_SIZE = 480


def _shrink_to_webp(image: Image.Image, size: int) -> BytesIO:
    """Shrink the image in place to fit size x size and encode it as WebP."""
    image.thumbnail((size, size))
    encoded = BytesIO()
    image.save(encoded, "WEBP", quality=80)
    encoded.seek(0)
    return encoded


def derivatives(source) -> tuple[BytesIO, BytesIO, int, int]:
    """Build the grid thumbnail and the lightbox preview of an image file.

    Returns the thumbnail, the preview, and the width and height of the
    original as it is meant to be viewed. Raises OSError when the file is not
    a readable image.
    """
    with Image.open(source) as image:
        # cameras store portrait shots sideways plus an EXIF rotation flag
        image = ImageOps.exif_transpose(image)
        width, height = image.size
        # largest first: the thumbnail is then cut from the preview
        preview = _shrink_to_webp(image, PREVIEW_SIZE)
        thumb = _shrink_to_webp(image, THUMB_SIZE)
    return thumb, preview, width, height
