import base64
import io

from bson import ObjectId
from PIL import Image, ImageChops

from app.core.database import db
from app.services import storage
from tests.conftest import jpeg, stored_image


def stored_bytes(key: str) -> bytes:
    file = io.BytesIO()
    storage.download(key, file)
    return file.getvalue()


async def tint_of(photo: dict) -> dict:
    return (await db.photos.find_one({"_id": ObjectId(photo["id"])}))["tint"]


def cells(tint: dict) -> Image.Image:
    """Rebuild the tint of a photo as the tiny picture it stands for."""
    size = (tint["width"], tint["height"])
    return Image.frombytes("RGB", size, base64.b64decode(tint["data"]))


def red_and_blue() -> io.BytesIO:
    """Build a JPEG whose left half is red and whose right half is blue."""
    image = Image.new("RGB", (400, 200), "red")
    image.paste("blue", (200, 0, 400, 200))
    file = io.BytesIO()
    image.save(file, "JPEG")
    file.seek(0)
    return file


async def test_a_photo_gets_small_protected_versions(create_folder, store_photo):
    folder = await create_folder("Summer")

    photo = await store_photo(folder["id"], "wide.jpg", jpeg(2000, 1000))

    thumb = stored_image(storage.protected_thumb_key(photo["id"]))
    preview = stored_image(storage.protected_preview_key(photo["id"]))
    # each fits its size on the longest side, in the proportions of the photo
    assert thumb.size == (240, 120)
    assert preview.size == (600, 300)
    assert thumb.format == preview.format == "WEBP"


async def test_a_small_photo_is_not_enlarged_to_protect_it(create_folder, store_photo):
    folder = await create_folder("Summer")

    photo = await store_photo(folder["id"], "small.jpg", jpeg(64, 48))

    assert stored_image(storage.protected_thumb_key(photo["id"])).size == (64, 48)
    assert stored_image(storage.protected_preview_key(photo["id"])).size == (64, 48)


async def test_a_photo_shot_sideways_is_protected_upright(create_folder, store_photo):
    folder = await create_folder("Summer")

    photo = await store_photo(folder["id"], "p.jpg", jpeg(64, 48, orientation=6))

    assert stored_image(storage.protected_preview_key(photo["id"])).size == (48, 64)


async def test_the_protected_versions_carry_no_colour(create_folder, store_photo):
    folder = await create_folder("Summer")

    photo = await store_photo(folder["id"], "colourful.jpg", red_and_blue())

    for key in (storage.protected_thumb_key, storage.protected_preview_key):
        red, green, blue = stored_image(key(photo["id"])).convert("RGB").split()
        # every pixel has the same red, green and blue, give or take what the
        # WebP encoding rounds off
        for one, other in ((red, green), (green, blue)):
            _, largest = ImageChops.difference(one, other).getextrema()
            assert largest <= 2


async def test_the_protected_versions_carry_the_watermark(create_folder, store_photo):
    folder = await create_folder("Summer")

    # one flat colour: without a mark every pixel would be the same grey
    photo = await store_photo(folder["id"], "flat.jpg", jpeg(600, 400))

    for key in (storage.protected_thumb_key, storage.protected_preview_key):
        darkest, lightest = stored_image(key(photo["id"])).convert("L").getextrema()
        # the light text and its dark outline, each mixed in at 40%
        assert lightest - darkest > 60


async def test_the_clean_versions_stay_clean(create_folder, store_photo):
    folder = await create_folder("Summer")

    photo = await store_photo(folder["id"], "flat.jpg", jpeg(600, 400))

    for key in (storage.thumb_key, storage.preview_key):
        darkest, lightest = stored_image(key(photo["id"])).convert("L").getextrema()
        assert lightest - darkest <= 2


async def test_no_two_photos_carry_the_same_mark(create_folder, store_photo):
    folder = await create_folder("Summer")

    # the very same file, twice
    first = await store_photo(folder["id"], "a.jpg", jpeg(600, 400))
    second = await store_photo(folder["id"], "b.jpg", jpeg(600, 400))

    for key in (storage.protected_thumb_key, storage.protected_preview_key):
        assert stored_bytes(key(first["id"])) != stored_bytes(key(second["id"]))
    # while their clean versions are identical
    assert stored_bytes(storage.preview_key(first["id"])) == stored_bytes(
        storage.preview_key(second["id"])
    )


async def test_a_photo_keeps_its_tint_in_forty_cells(create_folder, store_photo):
    folder = await create_folder("Summer")

    photo = await store_photo(folder["id"], "wide.jpg", jpeg(2000, 1000))

    tint = await tint_of(photo)
    assert (tint["width"], tint["height"]) == (40, 20)
    # three bytes per cell
    assert len(base64.b64decode(tint["data"])) == 40 * 20 * 3


async def test_the_tint_tells_where_each_colour_is(create_folder, store_photo):
    folder = await create_folder("Summer")

    photo = await store_photo(folder["id"], "halves.jpg", red_and_blue())

    picture = cells(await tint_of(photo))
    red, _, blue = picture.getpixel((5, 10))
    assert red > blue + 50
    red, _, blue = picture.getpixel((35, 10))
    assert blue > red + 50


async def test_the_tint_holds_no_light_or_dark(create_folder, store_photo):
    folder = await create_folder("Summer")
    # left half black, right half white: all light and no colour
    image = Image.new("RGB", (400, 200), "black")
    image.paste("white", (200, 0, 400, 200))
    file = io.BytesIO()
    image.save(file, "JPEG")
    file.seek(0)

    photo = await store_photo(folder["id"], "halves.jpg", file)

    # the two halves cannot be told apart: every cell is the same mid grey
    darkest, lightest = cells(await tint_of(photo)).convert("L").getextrema()
    assert lightest - darkest <= 3
    assert 120 <= darkest <= 136


async def test_the_admin_is_still_shown_the_clean_versions(
    admin, create_folder, store_photo
):
    folder = await create_folder("Summer")
    await store_photo(folder["id"])

    [photo] = (await admin.get(f"/folders/{folder['id']}")).json()["photos"]

    assert set(photo) == {
        "id",
        "filename",
        "width",
        "height",
        "thumb_url",
        "preview_url",
    }
    assert "protected" not in photo["thumb_url"] + photo["preview_url"]
