from datetime import datetime, timedelta, timezone

from bson import ObjectId

from app.core.database import db
from app.services import storage

ON_HOME = {"on_home": True}
ON_TOP = {"on_home": True, "on_top": True}


async def albums(visitor) -> list[dict]:
    return (await visitor.get("/storefront")).json()["albums"]


def filenames(album: dict) -> list[str]:
    return [photo["filename"] for photo in album["cover"]]


async def test_the_storefront_is_empty_until_something_is_put_on_it(visitor):
    response = await visitor.get("/storefront")

    assert response.status_code == 200
    assert response.json() == {"announcement": None, "albums": []}
    assert response.headers["cache-control"] == "no-store"


async def test_the_storefront_tells_anyone_the_announced_event(admin, visitor):
    tournament = {
        "name": "Torneo de tenis de mesa",
        "event_date": "2026-12-12",
        "place": "Gimnasio Municipal",
    }
    await admin.put("/announcement", json=tournament)

    assert (await visitor.get("/storefront")).json()["announcement"] == tournament


async def test_only_links_put_on_the_home_page_are_albums(
    visitor, summer, create_share
):
    await create_share(summer["id"])
    shown = await create_share(summer["id"], **ON_HOME)

    assert [album["token"] for album in await albums(visitor)] == [shown["token"]]


async def test_an_album_says_what_its_link_is(visitor, summer, create_share):
    share = await create_share(
        summer["id"],
        title="Final sub 15",
        event_date="2026-12-12",
        place="Gimnasio Municipal",
        **ON_TOP,
    )

    [album] = await albums(visitor)

    assert album == album | {
        "token": share["token"],
        "title": "Final sub 15",
        "event_date": "2026-12-12",
        "place": "Gimnasio Municipal",
        "monetized": False,
        "on_top": True,
        "photo_count": 3,
    }


async def test_an_album_without_a_title_goes_by_the_name_of_its_folder(
    visitor, summer, create_share
):
    await create_share(summer["id"], **ON_HOME)

    [album] = await albums(visitor)

    assert album["title"] == "Summer"


async def test_the_album_on_top_comes_first_and_the_rest_newest_first(
    visitor, summer, create_share
):
    oldest = await create_share(summer["id"], **ON_HOME)
    on_top = await create_share(summer["id"], **ON_TOP)
    newest = await create_share(summer["id"], **ON_HOME)

    shown = [album["token"] for album in await albums(visitor)]

    assert shown == [on_top["token"], newest["token"], oldest["token"]]


async def test_an_album_leaves_the_storefront_with_its_link(
    admin, visitor, summer, create_share
):
    in_an_hour = datetime.now(timezone.utc) + timedelta(hours=1)
    expiring = await create_share(
        summer["id"], expires_at=in_an_hour.isoformat(), **ON_HOME
    )
    revoked = await create_share(summer["id"], **ON_HOME)
    taken_off = await create_share(summer["id"], **ON_HOME)
    assert len(await albums(visitor)) == 3

    # one runs out of time, one is revoked, one is taken off the home page
    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    await db.shares.update_one(
        {"_id": ObjectId(expiring["id"])}, {"$set": {"expires_at": past}}
    )
    await admin.delete(f"/shares/{revoked['id']}")
    await admin.put(f"/shares/{taken_off['id']}", json={})

    assert await albums(visitor) == []


async def test_an_album_shows_the_cover_of_its_link(visitor, summer, create_share):
    cover = [summer["photos"]["c.jpg"]["id"], summer["photos"]["a.jpg"]["id"]]
    await create_share(summer["id"], cover_ids=cover, **ON_HOME)

    [album] = await albums(visitor)

    assert filenames(album) == ["a.jpg", "c.jpg"]


async def test_an_album_without_a_cover_shows_its_first_four_photos(
    visitor, summer, store_photo, create_share
):
    for name in ("d.jpg", "e.jpg"):
        await store_photo(summer["id"], name)
    await create_share(summer["id"], **ON_HOME)

    [album] = await albums(visitor)

    assert filenames(album) == ["a.jpg", "b.jpg", "c.jpg", "d.jpg"]
    assert album["photo_count"] == 5


async def test_every_photo_of_a_free_album_is_free(visitor, summer, create_share):
    await create_share(summer["id"], **ON_HOME)

    [album] = await albums(visitor)

    assert album["free_count"] == 3
    for photo in album["cover"]:
        assert photo["free"] is True
        assert storage.thumb_key(photo["id"]) in photo["thumb_url"]


async def test_the_cover_of_a_monetized_album_is_its_free_sample(
    visitor, summer, create_share
):
    sample = summer["photos"]["b.jpg"]["id"]
    await create_share(summer["id"], monetized=True, cover_ids=[sample], **ON_HOME)

    [album] = await albums(visitor)

    assert album["free_count"] == 1
    [photo] = album["cover"]
    assert photo["free"] is True
    assert storage.preview_key(sample) in photo["preview_url"]


async def test_a_monetized_album_without_a_cover_shows_nothing_clean(
    visitor, summer, create_share
):
    await create_share(summer["id"], monetized=True, **ON_HOME)

    response = await visitor.get("/storefront")

    [album] = response.json()["albums"]
    assert album["free_count"] == 0
    assert len(album["cover"]) == 3
    for photo in album["cover"]:
        assert photo["free"] is False
        assert storage.protected_thumb_key(photo["id"]) in photo["thumb_url"]
        for key in (storage.original_key, storage.thumb_key, storage.preview_key):
            assert key(photo["id"]) not in response.text
