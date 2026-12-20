import io
import re
from datetime import datetime, timedelta, timezone

from bson import ObjectId
from PIL import Image

from app.core.database import db
from app.services import storage

ON_HOME = {"on_home": True}
ON_TOP = {"on_home": True, "on_top": True}
# the picture of a page that has none of its own
DEFAULT = "http://localhost:5173/og.jpg"


def picture_of(share: dict) -> str:
    """The address of the picture of a link, as the tags name it."""
    return f"http://localhost:5173/api/og/{share['token']}.jpg"


async def tags(visitor, path: str) -> dict:
    """Ask for the tags of the page at a path, as {property: content}."""
    response = await visitor.get(f"/og/tags/{path}")
    assert response.status_code == 200
    return dict(re.findall(r'property="([^"]*)" content="([^"]*)"', response.text))


def red() -> io.BytesIO:
    """A photo that is told apart from those of the fixtures, which are teal."""
    file = io.BytesIO()
    Image.new("RGB", (64, 48), "red").save(file, "JPEG")
    file.seek(0)
    return file


async def test_the_home_page_with_nothing_on_it_goes_by_the_default_picture(visitor):
    shown = await tags(visitor, "")

    assert shown["og:title"] == "cherrypic"
    assert shown["og:image"] == DEFAULT
    assert "og:description" not in shown


async def test_the_home_page_goes_by_the_album_on_top(visitor, summer, create_share):
    on_top = await create_share(summer["id"], title="Final sub 15", **ON_TOP)
    await create_share(summer["id"], title="Newer", **ON_HOME)

    shown = await tags(visitor, "")

    assert shown["og:title"] == "cherrypic"
    assert shown["og:description"] == "Final sub 15"
    assert shown["og:image"] == picture_of(on_top)


async def test_the_home_page_with_no_album_on_top_goes_by_its_first_album(
    visitor, summer, create_share
):
    await create_share(summer["id"], title="Older", **ON_HOME)
    newest = await create_share(summer["id"], title="Newer", **ON_HOME)

    shown = await tags(visitor, "")

    assert shown["og:description"] == "Newer"
    assert shown["og:image"] == picture_of(newest)


async def test_a_link_off_the_home_page_is_not_what_the_home_page_goes_by(
    visitor, summer, create_share
):
    await create_share(summer["id"])

    assert (await tags(visitor, ""))["og:image"] == DEFAULT


async def test_a_link_says_its_title_its_photos_its_day_and_its_place(
    visitor, summer, create_share
):
    share = await create_share(
        summer["id"],
        title="Final sub 15",
        event_date="2026-12-05",
        place="Gimnasio Municipal",
    )

    shown = await tags(visitor, f"s/{share['token']}")

    assert shown["og:title"] == "Final sub 15"
    assert (
        shown["og:description"] == "3 photos · Saturday 5 December · Gimnasio Municipal"
    )
    assert shown["og:image"] == picture_of(share)


async def test_a_link_without_a_title_goes_by_the_name_of_its_folder(
    visitor, summer, create_share
):
    share = await create_share(summer["id"])

    shown = await tags(visitor, f"s/{share['token']}")

    assert shown["og:title"] == "Summer"
    assert shown["og:description"] == "3 photos"


async def test_what_a_link_says_cannot_break_out_of_its_tag(
    visitor, summer, create_share
):
    share = await create_share(summer["id"], title='"><script>alert(1)</script>')

    response = await visitor.get(f"/og/tags/s/{share['token']}")

    assert "<script>" not in response.text
    assert "&quot;&gt;&lt;script&gt;" in response.text


async def test_the_picture_of_a_link_is_made_of_the_photos_of_its_cover(
    visitor, summer, store_photo, create_share
):
    starred = await store_photo(summer["id"], "red.jpg", red())
    share = await create_share(summer["id"], cover_ids=[starred["id"]])

    response = await visitor.get(f"/og/{share['token']}.jpg")

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/jpeg"
    picture = Image.open(io.BytesIO(response.content))
    assert picture.size == (1200, 630)
    # the one photo of the cover fills everything but the spine with the logo
    red_part, green_part, _ = picture.getpixel((500, 300))
    assert red_part > 200 and green_part < 60


async def test_a_monetized_link_shows_its_free_samples_in_its_picture(
    visitor, summer, create_share
):
    sample = summer["photos"]["b.jpg"]["id"]
    share = await create_share(summer["id"], monetized=True, cover_ids=[sample])

    shown = await tags(visitor, f"s/{share['token']}")

    assert shown["og:image"] == picture_of(share)
    assert (await visitor.get(f"/og/{share['token']}.jpg")).status_code == 200


async def test_a_monetized_link_without_a_cover_never_shows_a_photo_in_its_picture(
    visitor, summer, create_share
):
    # none of its photos is free: it has nothing it may be shown by
    share = await create_share(summer["id"], monetized=True, **ON_TOP)

    assert (await tags(visitor, f"s/{share['token']}"))["og:image"] == DEFAULT
    assert (await tags(visitor, ""))["og:image"] == DEFAULT
    response = await visitor.get(f"/og/{share['token']}.jpg")
    assert response.status_code == 307
    assert response.headers["location"] == DEFAULT


async def test_a_link_that_is_gone_goes_by_the_default_picture(
    admin, visitor, summer, create_share
):
    in_an_hour = datetime.now(timezone.utc) + timedelta(hours=1)
    expired = await create_share(summer["id"], expires_at=in_an_hour.isoformat())
    revoked = await create_share(summer["id"])
    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    await db.shares.update_one(
        {"_id": ObjectId(expired["id"])}, {"$set": {"expires_at": past}}
    )
    await admin.delete(f"/shares/{revoked['id']}")

    for token in (expired["token"], revoked["token"], "never-existed"):
        shown = await tags(visitor, f"s/{token}")
        assert shown["og:title"] == "cherrypic"
        assert shown["og:image"] == DEFAULT
        response = await visitor.get(f"/og/{token}.jpg")
        assert response.status_code == 307
        assert response.headers["location"] == DEFAULT


async def test_every_other_page_goes_by_the_default_picture(visitor):
    for path in ("login", "admin", "orders/some-token", "nowhere/at/all"):
        shown = await tags(visitor, path)
        assert shown["og:title"] == "cherrypic"
        assert shown["og:image"] == DEFAULT


async def test_a_picture_that_cannot_be_built_gives_way_to_the_default_one(
    visitor, summer, create_share
):
    share = await create_share(summer["id"])
    for photo in summer["photos"].values():
        storage.delete(storage.preview_key(photo["id"]))

    response = await visitor.get(f"/og/{share['token']}.jpg")

    assert response.status_code == 307
    assert response.headers["location"] == DEFAULT
