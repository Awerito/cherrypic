import base64
import random

from PIL import Image, ImageDraw, ImageFont, ImageOps

TEXT = "cherrypic"
# how solid the mark is over the photo, from 0 to 1
OPACITY = 0.40
# cells on the longest side of the tint of a photo
TINT_SIZE = 40

# installed by the Dockerfile. Loaded here, once, so a missing font stops the
# backend at start instead of failing every upload
_FONT = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")


def _warp(image: Image.Image, rng: random.Random) -> Image.Image:
    """Bend an image by pushing the corners of a grid laid over it.

    Neighbouring cells share their corners, so the bend has no tears.
    """
    cells = 6
    width, height = image.size
    cell_w, cell_h = width / cells, height / cells
    # how far a corner may move, as a fraction of a cell
    push = 0.2
    corners = [
        [
            (
                (x + rng.uniform(-push, push)) * cell_w,
                (y + rng.uniform(-push, push)) * cell_h,
            )
            for x in range(cells + 1)
        ]
        for y in range(cells + 1)
    ]
    mesh = []
    for y in range(cells):
        for x in range(cells):
            target = (
                int(x * cell_w),
                int(y * cell_h),
                int((x + 1) * cell_w),
                int((y + 1) * cell_h),
            )
            # source quad in the order MESH takes it: NW, SW, SE, NE
            source = (
                *corners[y][x],
                *corners[y + 1][x],
                *corners[y + 1][x + 1],
                *corners[y][x + 1],
            )
            mesh.append((target, source))
    return image.transform(
        image.size, Image.Transform.MESH, mesh, Image.Resampling.BICUBIC
    )


def _layer(size: tuple[int, int], rng: random.Random) -> Image.Image:
    """Build a transparent layer of tiled text.

    The angle, the position and the bend of the tiling come from rng.
    """
    width, height = size
    # a square that still covers the photo after being rotated and shifted
    side = int((width**2 + height**2) ** 0.5) + 300
    layer = Image.new("RGBA", (side, side))
    draw = ImageDraw.Draw(layer)
    font = _FONT.font_variant(size=max(width, height) // 14)
    step_x = int(draw.textlength(TEXT, font=font) * 1.3)
    step_y = int(font.size * 2.4)
    alpha = int(255 * OPACITY)
    stroke = max(1, font.size // 20)
    # the text is drawn once, on a tile of its own, and the tile is laid
    # wherever the text goes: drawing it anew at each place costs far more.
    # Tiles never overlap, so laying them is the same as drawing each one
    left, top, right, bottom = draw.textbbox(
        (0, 0), TEXT, font=font, stroke_width=stroke
    )
    tile = Image.new("RGBA", (right - left, bottom - top))
    ImageDraw.Draw(tile).text(
        (-left, -top),
        TEXT,
        font=font,
        fill=(255, 255, 255, alpha),
        # dark outline: the mark shows on light and on dark areas
        stroke_width=stroke,
        stroke_fill=(0, 0, 0, alpha),
    )
    start = rng.randrange(step_x)
    for row, y in enumerate(range(0, side, step_y)):
        # every other row is shifted half a step, like bricks
        shift = start + (row % 2) * step_x // 2
        for x in range(-2 * step_x, side, step_x):
            layer.paste(tile, (x + shift + left, y + top))
    layer = layer.rotate(rng.uniform(-38, -22), resample=Image.Resampling.BICUBIC)
    layer = _warp(layer, rng)
    left = (side - width) // 2 + rng.randint(-100, 100)
    top = (side - height) // 2 + rng.randint(-100, 100)
    return layer.crop((left, top, left + width, top + height))


def mark(image: Image.Image) -> Image.Image:
    """Return the image in black and white with the watermark tiled over it.

    No two calls lay the mark the same way: one mark repeated over many
    photos can be worked out from them and taken off.
    """
    gray = ImageOps.grayscale(image).convert("RGBA")
    # unseeded: draws from the randomness of the operating system
    return Image.alpha_composite(gray, _layer(gray.size, random.Random())).convert(
        "RGB"
    )


def tint(image: Image.Image) -> dict:
    """Reduce an image to a few cells that keep its tint and drop its light.

    Returns the width and height in cells and their RGB bytes in base64. With
    every cell at the same light, no shape of the photo is left in it.
    """
    small = image.convert("RGB")
    small.thumbnail((TINT_SIZE, TINT_SIZE))
    # Y is the light of each pixel, Cb and Cr its tint
    _, blue, red = small.convert("YCbCr").split()
    flat = Image.merge("YCbCr", (Image.new("L", small.size, 128), blue, red))
    return {
        "width": small.width,
        "height": small.height,
        "data": base64.b64encode(flat.convert("RGB").tobytes()).decode(),
    }
