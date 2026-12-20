import html
from datetime import date
from io import BytesIO
from itertools import pairwise
from pathlib import Path

from PIL import Image, ImageOps

from app.core import config
from app.services import folders, photos, shares, storage

# what a page with nothing of its own to say goes by
SITE = "cherrypic"
# the picture of a page that has none of its own: a file of the frontend
DEFAULT_PICTURE = f"{config.APP_ORIGIN}/og.jpg"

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


def compose(shown: list[Image.Image]) -> BytesIO:
    """Build the picture of a link, as a JPEG, from the photos of its cover."""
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


async def cover(share: dict) -> list[dict]:
    """List the photos a link is shown by where it is sent, PLACES at most.

    Only photos of its cover that a visitor gets as they are: a photo that
    is not free is never part of a picture. None for a monetized link
    without a cover, which then goes by the default picture.
    """
    free = shares.free_ids(share)
    wanted = [
        photo_id for photo_id in shares.shown_cover_ids(share) if photo_id in free
    ]
    return (await photos.find_ready(share["folder_id"], wanted))[:PLACES]


def picture(cover: list[dict]) -> BytesIO:
    """Build the picture of a link from the previews of the photos of its cover."""
    # ponytail: built again each time it is asked for, keep it in the bucket
    # if chat apps start asking often
    previews = []
    for photo in cover:
        file = BytesIO()
        storage.download(storage.preview_key(photo["_id"]), file)
        previews.append(Image.open(file))
    return compose(previews)


def _tags(title: str, description: str, picture_url: str) -> str:
    """Write the tags chat and social apps read to show a page that is sent."""
    properties = {
        "og:type": "website",
        "og:title": title,
        "og:description": description,
        "og:image": picture_url,
        "og:image:width": WIDTH,
        "og:image:height": HEIGHT,
    }
    tags = [
        f'<meta property="{name}" content="{html.escape(str(content))}" />'
        for name, content in properties.items()
        if content
    ]
    # X shows the picture large only when asked to
    tags.append('<meta name="twitter:card" content="summary_large_image" />')
    return "\n".join(tags)


async def _picture_url(share: dict) -> str:
    """Return the address of the picture of a link, the default one when it
    has no photo to be shown by."""
    if await cover(share):
        return f"{config.APP_ORIGIN}/api/og/{share['token']}.jpg"
    return DEFAULT_PICTURE


async def _title(share: dict) -> str:
    return share["title"] or (await folders.get(share["folder_id"]))["name"]


def default_tags() -> str:
    """Write the tags of a page with nothing of its own to show."""
    return _tags(SITE, "", DEFAULT_PICTURE)


async def link_tags(share: dict) -> str:
    """Write the tags of the page of a link: its title, how many photos it
    has, its day and its place."""
    count = len(share["photo_ids"])
    said = [f"{count} photo{'' if count == 1 else 's'}"]
    if share["event_date"]:
        # %-d: the day of the month without a leading zero
        said.append(date.fromisoformat(share["event_date"]).strftime("%A %-d %B"))
    if share["place"]:
        said.append(share["place"])
    return _tags(await _title(share), " · ".join(said), await _picture_url(share))


async def home_tags() -> str:
    """Write the tags of the home page: it goes by the album on top, or by
    its first one without any on top."""
    albums = await shares.list_on_home()
    if not albums:
        return default_tags()
    return _tags(SITE, await _title(albums[0]), await _picture_url(albums[0]))
