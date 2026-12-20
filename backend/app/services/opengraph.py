from io import BytesIO
from itertools import pairwise
from pathlib import Path

from PIL import Image, ImageOps

# the picture a link is shown by where it is sent, in the size chat and
# social apps ask for
WIDTH, HEIGHT = 1200, 630
# photos a picture shows at most
PLACES = 4
# pixels between photos, in the ink of the app
GAP = 2
INK = "#111111"
# How much of the width of a cover one unit of aspect ratio takes in a row,
# as on the home page: frontend/src/lib/mosaic.ts
ROW = 0.284

# the strip with the logo down the right side. As wide as what the mosaic,
# in the proportions it has on the home page, leaves of the picture
SPINE = Image.open(Path(__file__).parent.parent / "assets" / "spine.png").convert("RGB")


def _rows(ratios: list[float]) -> list[list[int]]:
    """Split the photos of a cover in rows, given their aspect ratios.

    One or two share a row, and so do photos narrow enough to all fit in the
    first. Otherwise two rows, split where they come out closest in width.
    Returns the positions of the photos of each row.
    """
    total = sum(ratios)
    places = list(range(len(ratios)))
    if len(ratios) <= 2 or total * ROW <= 1:
        return [places]
    # how much wider the first row is than the second, for each split
    gaps = [abs(2 * sum(ratios[: at + 1]) - total) for at in places[:-1]]
    first = gaps.index(min(gaps)) + 1
    return [places[:first], places[first:]]


def _widths(ratios: list[float], height: int, width: int) -> list[int]:
    """Size the photos of a row to fill it together, as the browser does.

    Each starts as wide as its shape makes it at that height. Room left over
    is shared evenly, and room missing is taken from each in proportion.
    """
    room = width - GAP * (len(ratios) - 1)
    natural = [ratio * height for ratio in ratios]
    spare = room - sum(natural)
    if spare >= 0:
        exact = [wide + spare / len(natural) for wide in natural]
    else:
        exact = [wide * room / sum(natural) for wide in natural]
    # whole pixels that still add up to the room
    edges = [round(sum(exact[:at])) for at in range(len(exact) + 1)]
    return [end - start for start, end in pairwise(edges)]


def compose(photos: list[Image.Image]) -> BytesIO:
    """Build the picture of a link, as a JPEG, from the photos of its cover."""
    shown = photos[:PLACES]
    picture = Image.new("RGB", (WIDTH, HEIGHT), INK)
    picture.paste(SPINE, (WIDTH - SPINE.width, 0))
    ratios = [photo.width / photo.height for photo in shown]
    rows = _rows(ratios)
    height = (HEIGHT - GAP * (len(rows) - 1)) // len(rows)
    for at, row in enumerate(rows):
        widths = _widths([ratios[place] for place in row], height, WIDTH - SPINE.width)
        left = 0
        for place, wide in zip(row, widths):
            # cut around its centre to the shape of its place
            fitted = ImageOps.fit(shown[place].convert("RGB"), (wide, height))
            picture.paste(fitted, (left, at * (height + GAP)))
            left += wide + GAP
    encoded = BytesIO()
    picture.save(encoded, "JPEG", quality=85)
    encoded.seek(0)
    return encoded
