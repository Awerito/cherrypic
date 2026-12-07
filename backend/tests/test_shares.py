from datetime import datetime, timedelta, timezone

import pytest
from bson import ObjectId

from app.core.database import db

# an id with the right shape that belongs to nothing
MISSING = "0123456789abcdef01234567"

# what a link is when nothing is asked of it
PLAIN = {
    "expires_at": None,
    "cover_ids": [],
    "monetized": False,
    "title": "",
    "event_date": None,
    "place": "",
    "on_home": False,
    "on_top": False,
}


def in_an_hour() -> str:
    """An hour from now, to the second."""
    now = datetime.now(timezone.utc).replace(microsecond=0)
    return (now + timedelta(hours=1)).isoformat()


def ids(folder: dict, *names: str) -> list[str]:
    """The ids of the photos of the summer folder with those filenames."""
    return [folder["photos"][name]["id"] for name in names]


async def expire(share: dict):
    """Move the end of a link into the past, as if its time had run out."""
    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    await db.shares.update_one(
        {"_id": ObjectId(share["id"])}, {"$set": {"expires_at": past}}
    )


async def links_of(admin, folder_id: str) -> list[dict]:
    return (await admin.get(f"/folders/{folder_id}/shares")).json()


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("POST", f"/folders/{MISSING}/shares"),
        ("GET", f"/folders/{MISSING}/shares"),
        ("PUT", f"/shares/{MISSING}"),
        ("DELETE", f"/shares/{MISSING}"),
    ],
)
async def test_share_links_are_for_the_admin_only(visitor, method, path):
    assert (await visitor.request(method, path)).status_code == 401


async def test_a_link_shows_the_photos_its_folder_holds_and_stays_plain(
    summer, create_share
):
    share = await create_share(summer["id"])

    assert share["photo_ids"] == ids(summer, "a.jpg", "b.jpg", "c.jpg")
    assert share["photo_count"] == 3
    assert share == share | PLAIN
    # 16 random bytes, written in 22 URL-safe characters
    assert len(share["token"]) == 22


async def test_a_folder_without_a_stored_photo_cannot_be_shared(admin, create_folder):
    folder = await create_folder("Summer")

    created = await admin.post(f"/folders/{folder['id']}/shares", json={})

    assert created.status_code == 422


async def test_every_link_gets_its_own_token(summer, create_share):
    tokens = {(await create_share(summer["id"]))["token"] for _ in range(5)}

    assert len(tokens) == 5


async def test_a_link_can_expire(summer, create_share):
    expires_at = in_an_hour()

    share = await create_share(summer["id"], expires_at=expires_at)

    assert datetime.fromisoformat(share["expires_at"]) == datetime.fromisoformat(
        expires_at
    )


async def test_creating_a_link_answers_exactly_what_was_stored(
    admin, summer, create_share
):
    # finer than the millisecond the database keeps
    expires_at = "2099-01-01T00:00:00.123456+00:00"

    created = await create_share(summer["id"], expires_at=expires_at)

    assert created["expires_at"] == "2099-01-01T00:00:00.123000Z"
    assert await links_of(admin, summer["id"]) == [created]


@pytest.mark.parametrize(
    "expires_at",
    [
        # already past
        "2020-01-01T00:00:00+00:00",
        # no time zone: the moment it names is not known
        "2099-01-01T00:00:00",
    ],
)
async def test_the_end_of_a_link_is_a_known_moment_in_the_future(
    admin, summer, expires_at
):
    created = await admin.post(
        f"/folders/{summer['id']}/shares", json={"expires_at": expires_at}
    )

    assert created.status_code == 422


async def test_a_link_cannot_point_to_a_folder_that_does_not_exist(admin):
    created = await admin.post(f"/folders/{MISSING}/shares", json={})

    assert created.status_code == 404


async def test_a_link_can_show_only_some_photos(summer, create_share):
    share = await create_share(summer["id"], photo_ids=ids(summer, "c.jpg", "a.jpg"))

    # ordered by filename, whatever the order they were asked in
    assert share["photo_ids"] == ids(summer, "a.jpg", "c.jpg")
    assert share["photo_count"] == 2


async def test_a_link_keeps_only_photos_of_its_folder(
    summer, create_folder, store_photo, create_share
):
    winter = await create_folder("Winter")
    other = await store_photo(winter["id"])
    mine = ids(summer, "a.jpg")

    share = await create_share(summer["id"], photo_ids=mine + [other["id"]])

    assert share["photo_ids"] == mine


@pytest.mark.parametrize("photo_ids", [[], [MISSING]])
async def test_a_link_needs_a_photo_of_its_folder(admin, summer, photo_ids):
    created = await admin.post(
        f"/folders/{summer['id']}/shares", json={"photo_ids": photo_ids}
    )

    assert created.status_code == 422


async def test_the_links_of_a_folder_are_listed_newest_first(
    admin, summer, create_share
):
    first = await create_share(summer["id"])
    second = await create_share(summer["id"])

    listed = await links_of(admin, summer["id"])

    assert [share["id"] for share in listed] == [second["id"], first["id"]]
    # the folder itself carries them too
    detail = (await admin.get(f"/folders/{summer['id']}")).json()
    assert [share["id"] for share in detail["shares"]] == [second["id"], first["id"]]


async def test_a_revoked_link_is_gone(admin, summer, create_share):
    share = await create_share(summer["id"])

    revoked = await admin.delete(f"/shares/{share['id']}")

    assert revoked.status_code == 204
    assert await links_of(admin, summer["id"]) == []
    assert (await admin.delete(f"/shares/{share['id']}")).status_code == 404


async def test_an_expired_link_is_no_longer_listed(admin, summer, create_share):
    share = await create_share(summer["id"], expires_at=in_an_hour())
    kept = await create_share(summer["id"])

    await expire(share)

    assert [link["id"] for link in await links_of(admin, summer["id"])] == [kept["id"]]


async def test_a_link_loses_the_photos_that_get_deleted(admin, summer, create_share):
    both = ids(summer, "a.jpg", "b.jpg")
    await create_share(summer["id"], photo_ids=both, cover_ids=both)

    await admin.post(
        f"/folders/{summer['id']}/photos/delete",
        json={"photo_ids": ids(summer, "a.jpg")},
    )

    [share] = await links_of(admin, summer["id"])
    assert share["photo_ids"] == ids(summer, "b.jpg")
    assert share["photo_count"] == 1
    # and so does its cover
    assert share["cover_ids"] == ids(summer, "b.jpg")


async def test_a_link_left_without_photos_is_deleted(admin, summer, create_share):
    await create_share(summer["id"], photo_ids=ids(summer, "a.jpg"))
    wider = await create_share(summer["id"])

    await admin.post(
        f"/folders/{summer['id']}/photos/delete",
        json={"photo_ids": ids(summer, "a.jpg")},
    )

    # the other link stays: it still shows photos
    [left] = await links_of(admin, summer["id"])
    assert left["id"] == wider["id"]
    assert left["photo_ids"] == ids(summer, "b.jpg", "c.jpg")


async def test_a_link_can_be_created_with_everything_set(admin, summer, create_share):
    asked = {
        "photo_ids": ids(summer, "a.jpg", "b.jpg"),
        "cover_ids": ids(summer, "b.jpg"),
        "monetized": True,
        "title": "Final sub 15",
        "event_date": "2026-12-12",
        "place": "Gimnasio Municipal",
        "on_home": True,
        "on_top": True,
    }

    share = await create_share(summer["id"], **asked)

    assert share == share | asked
    assert await links_of(admin, summer["id"]) == [share]


async def test_a_link_can_be_changed_entirely(admin, summer, create_share):
    share = await create_share(summer["id"])
    asked = {
        "photo_ids": ids(summer, "b.jpg", "c.jpg"),
        "cover_ids": ids(summer, "c.jpg"),
        "monetized": True,
        "title": "Final sub 15",
        "event_date": "2026-12-12",
        "place": "Gimnasio Municipal",
        "on_home": True,
        "on_top": True,
    }

    changed = await admin.put(f"/shares/{share['id']}", json=asked)

    assert changed.status_code == 200
    # it stays the same link: same address, same age
    assert changed.json() == share | asked | {"photo_count": 2}
    assert await links_of(admin, summer["id"]) == [changed.json()]


async def test_a_change_says_everything_and_what_it_leaves_out_goes_plain(
    admin, summer, create_share
):
    share = await create_share(
        summer["id"],
        photo_ids=ids(summer, "a.jpg"),
        cover_ids=ids(summer, "a.jpg"),
        expires_at=in_an_hour(),
        monetized=True,
        title="Final sub 15",
        event_date="2026-12-12",
        place="Gimnasio Municipal",
        on_home=True,
        on_top=True,
    )

    changed = await admin.put(f"/shares/{share['id']}", json={})

    everything = {"photo_ids": ids(summer, "a.jpg", "b.jpg", "c.jpg"), "photo_count": 3}
    assert changed.json() == share | PLAIN | everything


async def test_the_end_of_a_link_can_be_moved(admin, summer, create_share):
    share = await create_share(summer["id"], expires_at=in_an_hour())

    later = "2099-01-01T00:00:00+00:00"
    changed = await admin.put(f"/shares/{share['id']}", json={"expires_at": later})

    assert changed.json()["expires_at"] == "2099-01-01T00:00:00Z"


async def test_the_cover_of_a_link_is_among_the_photos_it_shows(
    admin, summer, create_folder, store_photo, create_share
):
    winter = await create_folder("Winter")
    elsewhere = await store_photo(winter["id"])
    share = await create_share(summer["id"])
    path = f"/folders/{summer['id']}/shares"

    for cover_ids in (ids(summer, "b.jpg"), [elsewhere["id"]], [MISSING]):
        asked = {"photo_ids": ids(summer, "a.jpg"), "cover_ids": cover_ids}
        assert (await admin.post(path, json=asked)).status_code == 422
        changed = await admin.put(f"/shares/{share['id']}", json=asked)
        assert changed.status_code == 422

    # nothing was created, and the link is as it was
    assert await links_of(admin, summer["id"]) == [share]


async def test_the_cover_follows_the_order_of_the_photos(summer, create_share):
    share = await create_share(summer["id"], cover_ids=ids(summer, "c.jpg", "a.jpg"))

    assert share["cover_ids"] == ids(summer, "a.jpg", "c.jpg")


async def test_only_a_link_on_the_home_page_goes_on_top_of_it(
    admin, summer, create_share
):
    share = await create_share(summer["id"])
    asked = {"on_home": False, "on_top": True}

    created = await admin.post(f"/folders/{summer['id']}/shares", json=asked)
    changed = await admin.put(f"/shares/{share['id']}", json=asked)

    assert created.status_code == 422
    assert changed.status_code == 422


async def test_only_one_link_is_on_top_of_the_home_page(
    admin, summer, create_folder, store_photo, create_share
):
    winter = await create_folder("Winter")
    await store_photo(winter["id"])
    on_top = {"on_home": True, "on_top": True}

    first = await create_share(summer["id"], **on_top)
    second = await create_share(winter["id"], **on_top)

    # the first one stepped down, and is still on the home page
    [first] = await links_of(admin, summer["id"])
    assert (first["on_home"], first["on_top"]) == (True, False)
    assert second["on_top"] is True

    # changing a link to be on top takes the other one down as well
    await admin.put(f"/shares/{first['id']}", json=on_top)

    assert (await links_of(admin, summer["id"]))[0]["on_top"] is True
    assert (await links_of(admin, winter["id"]))[0]["on_top"] is False


async def test_a_title_and_a_place_are_trimmed(summer, create_share):
    share = await create_share(summer["id"], title="  Final sub 15 ", place=" Alerce ")

    assert (share["title"], share["place"]) == ("Final sub 15", "Alerce")


@pytest.mark.parametrize(
    "asked",
    [
        {"title": "x" * 201},
        {"place": "x" * 201},
        # not a day of the calendar
        {"event_date": "2026-02-30"},
        # not written as year, month, day
        {"event_date": "12/12/2026"},
    ],
)
async def test_what_a_link_says_about_its_event_has_limits(admin, summer, asked):
    created = await admin.post(f"/folders/{summer['id']}/shares", json=asked)

    assert created.status_code == 422


async def test_changing_a_link_is_for_links_that_exist(admin, summer, create_share):
    share = await create_share(summer["id"], expires_at=in_an_hour())

    assert (await admin.put(f"/shares/{MISSING}", json={})).status_code == 404

    await expire(share)
    assert (await admin.put(f"/shares/{share['id']}", json={})).status_code == 404


async def test_a_link_is_not_monetized_unless_asked(summer, create_share):
    plain = await create_share(summer["id"])
    monetized = await create_share(summer["id"], monetized=True)

    assert plain["monetized"] is False
    assert monetized["monetized"] is True


async def test_a_link_can_be_monetized_later_and_freed_again(
    admin, summer, create_share
):
    share = await create_share(summer["id"])

    switched = await admin.put(
        f"/shares/{share['id']}/monetized", json={"monetized": True}
    )

    assert switched.status_code == 200
    assert switched.json() == share | {"monetized": True}
    assert await links_of(admin, summer["id"]) == [switched.json()]

    freed = await admin.put(
        f"/shares/{share['id']}/monetized", json={"monetized": False}
    )

    assert freed.json() == share
    assert await links_of(admin, summer["id"]) == [share]


async def test_monetizing_is_for_the_admin_and_for_links_that_exist(
    admin, visitor, summer, create_share
):
    share = await create_share(summer["id"], expires_at=in_an_hour())
    path = f"/shares/{share['id']}/monetized"

    assert (await visitor.put(path, json={"monetized": True})).status_code == 401
    missing = await admin.put(f"/shares/{MISSING}/monetized", json={"monetized": True})
    assert missing.status_code == 404
    assert (await admin.put(path, json={})).status_code == 422

    await expire(share)
    assert (await admin.put(path, json={"monetized": True})).status_code == 404
