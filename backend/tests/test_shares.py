from datetime import datetime, timedelta, timezone

import pytest
from bson import ObjectId

from app.core.database import db

# an id with the right shape that belongs to nothing
MISSING = "0123456789abcdef01234567"


def in_an_hour() -> str:
    """An hour from now, to the second."""
    now = datetime.now(timezone.utc).replace(microsecond=0)
    return (now + timedelta(hours=1)).isoformat()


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
        ("DELETE", f"/shares/{MISSING}"),
    ],
)
async def test_share_links_are_for_the_admin_only(visitor, method, path):
    assert (await visitor.request(method, path)).status_code == 401


async def test_a_link_to_a_folder_covers_all_of_it_and_never_expires(
    create_folder, create_share
):
    folder = await create_folder("Summer")

    share = await create_share(folder["id"])

    assert share["expires_at"] is None
    assert share["photo_ids"] is None
    assert share["photo_count"] is None
    # 16 random bytes, written in 22 URL-safe characters
    assert len(share["token"]) == 22


async def test_every_link_gets_its_own_token(create_folder, create_share):
    folder = await create_folder("Summer")

    tokens = {(await create_share(folder["id"]))["token"] for _ in range(5)}

    assert len(tokens) == 5


async def test_a_link_can_expire(create_folder, create_share):
    folder = await create_folder("Summer")
    expires_at = in_an_hour()

    share = await create_share(folder["id"], expires_at=expires_at)

    assert datetime.fromisoformat(share["expires_at"]) == datetime.fromisoformat(
        expires_at
    )


async def test_creating_a_link_answers_exactly_what_was_stored(
    admin, create_folder, create_share
):
    folder = await create_folder("Summer")
    # finer than the millisecond the database keeps
    expires_at = "2099-01-01T00:00:00.123456+00:00"

    created = await create_share(folder["id"], expires_at=expires_at)

    assert created["expires_at"] == "2099-01-01T00:00:00.123000Z"
    assert await links_of(admin, folder["id"]) == [created]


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
    admin, create_folder, expires_at
):
    folder = await create_folder("Summer")

    created = await admin.post(
        f"/folders/{folder['id']}/shares", json={"expires_at": expires_at}
    )

    assert created.status_code == 422


async def test_a_link_cannot_point_to_a_folder_that_does_not_exist(admin):
    created = await admin.post(f"/folders/{MISSING}/shares", json={})

    assert created.status_code == 404


async def test_a_link_can_cover_only_some_photos(
    create_folder, store_photo, create_share
):
    folder = await create_folder("Summer")
    a = await store_photo(folder["id"], "a.jpg")
    await store_photo(folder["id"], "b.jpg")
    c = await store_photo(folder["id"], "c.jpg")

    share = await create_share(folder["id"], photo_ids=[c["id"], a["id"]])

    assert sorted(share["photo_ids"]) == sorted([a["id"], c["id"]])
    assert share["photo_count"] == 2


async def test_a_selection_keeps_only_photos_of_its_folder(
    create_folder, store_photo, create_share
):
    summer = await create_folder("Summer")
    winter = await create_folder("Winter")
    mine = await store_photo(summer["id"])
    other = await store_photo(winter["id"])

    share = await create_share(summer["id"], photo_ids=[mine["id"], other["id"]])

    assert share["photo_ids"] == [mine["id"]]


@pytest.mark.parametrize("photo_ids", [[], [MISSING]])
async def test_a_selection_needs_a_photo_of_the_folder(admin, create_folder, photo_ids):
    folder = await create_folder("Summer")

    created = await admin.post(
        f"/folders/{folder['id']}/shares", json={"photo_ids": photo_ids}
    )

    assert created.status_code == 422


async def test_the_links_of_a_folder_are_listed_newest_first(
    admin, create_folder, create_share
):
    folder = await create_folder("Summer")
    first = await create_share(folder["id"])
    second = await create_share(folder["id"])

    listed = await links_of(admin, folder["id"])

    assert [share["id"] for share in listed] == [second["id"], first["id"]]
    # the folder itself carries them too
    detail = (await admin.get(f"/folders/{folder['id']}")).json()
    assert [share["id"] for share in detail["shares"]] == [second["id"], first["id"]]


async def test_a_revoked_link_is_gone(admin, create_folder, create_share):
    folder = await create_folder("Summer")
    share = await create_share(folder["id"])

    revoked = await admin.delete(f"/shares/{share['id']}")

    assert revoked.status_code == 204
    assert await links_of(admin, folder["id"]) == []
    assert (await admin.delete(f"/shares/{share['id']}")).status_code == 404


async def test_an_expired_link_is_no_longer_listed(admin, create_folder, create_share):
    folder = await create_folder("Summer")
    share = await create_share(folder["id"], expires_at=in_an_hour())
    kept = await create_share(folder["id"])

    await expire(share)

    assert [link["id"] for link in await links_of(admin, folder["id"])] == [kept["id"]]


async def test_a_selection_loses_the_photos_that_get_deleted(
    admin, create_folder, store_photo, create_share
):
    folder = await create_folder("Summer")
    a = await store_photo(folder["id"], "a.jpg")
    b = await store_photo(folder["id"], "b.jpg")
    await store_photo(folder["id"], "c.jpg")
    await create_share(folder["id"], photo_ids=[a["id"], b["id"]])

    await admin.post(
        f"/folders/{folder['id']}/photos/delete", json={"photo_ids": [a["id"]]}
    )

    [share] = await links_of(admin, folder["id"])
    assert share["photo_ids"] == [b["id"]]
    assert share["photo_count"] == 1


async def test_a_selection_left_without_photos_is_deleted(
    admin, create_folder, store_photo, create_share
):
    folder = await create_folder("Summer")
    a = await store_photo(folder["id"], "a.jpg")
    await store_photo(folder["id"], "b.jpg")
    await create_share(folder["id"], photo_ids=[a["id"]])
    whole = await create_share(folder["id"])

    await admin.post(
        f"/folders/{folder['id']}/photos/delete", json={"photo_ids": [a["id"]]}
    )

    # the link to the whole folder stays: the folder still has a photo
    assert [link["id"] for link in await links_of(admin, folder["id"])] == [whole["id"]]


async def test_a_link_is_not_protected_unless_asked(create_folder, create_share):
    folder = await create_folder("Summer")

    plain = await create_share(folder["id"])
    protected = await create_share(folder["id"], protected=True)

    assert plain["protected"] is False
    assert protected["protected"] is True


async def test_a_link_can_be_protected_later_and_freed_again(
    admin, create_folder, create_share
):
    folder = await create_folder("Summer")
    share = await create_share(folder["id"])

    switched = await admin.put(
        f"/shares/{share['id']}/protected", json={"protected": True}
    )

    assert switched.status_code == 200
    assert switched.json() == share | {"protected": True}
    assert await links_of(admin, folder["id"]) == [switched.json()]

    freed = await admin.put(
        f"/shares/{share['id']}/protected", json={"protected": False}
    )

    assert freed.json() == share
    assert await links_of(admin, folder["id"]) == [share]


async def test_protecting_is_for_the_admin_and_for_links_that_exist(
    admin, visitor, create_folder, create_share
):
    folder = await create_folder("Summer")
    share = await create_share(folder["id"], expires_at=in_an_hour())
    path = f"/shares/{share['id']}/protected"

    assert (await visitor.put(path, json={"protected": True})).status_code == 401
    missing = await admin.put(f"/shares/{MISSING}/protected", json={"protected": True})
    assert missing.status_code == 404
    assert (await admin.put(path, json={})).status_code == 422

    await expire(share)
    assert (await admin.put(path, json={"protected": True})).status_code == 404
