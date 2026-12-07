import io
from datetime import datetime, timezone

import pytest
from bson import ObjectId

from app.core import versions
from app.core.database import db
from app.services import storage, upgrades
from tests.conftest import jpeg, register_photo, send_file, stored_image
from tests.reset import FILES_PER_PHOTO, stored_keys

CREATED = datetime(2026, 1, 1, tzinfo=timezone.utc)


async def stored(collection: str, name: str) -> dict:
    """Read a document back by its name, without its id."""
    return await db[collection].find_one({"name": name}, {"_id": 0})


def test_every_version_but_the_first_has_the_upgrade_that_leads_to_it():
    for collection, current in upgrades.CURRENT.items():
        for version in range(1, current):
            assert (collection, version) in upgrades.STEPS
    # and no upgrade is left over, leading to a version nothing declares
    for collection, version in upgrades.STEPS:
        assert version < upgrades.CURRENT[collection]


async def test_new_documents_are_written_at_the_current_version(
    create_folder, store_photo, create_share
):
    folder = await create_folder("Summer")
    await store_photo(folder["id"])
    await create_share(folder["id"])

    assert (await db.folders.find_one())["schema_version"] == versions.FOLDERS
    assert (await db.photos.find_one())["schema_version"] == versions.PHOTOS
    assert (await db.shares.find_one())["schema_version"] == versions.SHARES


@pytest.mark.parametrize(
    ("old", "on_home"),
    [
        # from before folders could be on the home page at all
        ({"name": "Summer", "created_at": CREATED}, False),
        # from before versions were written, off and on the home page
        ({"name": "Summer", "created_at": CREATED, "on_home": False}, False),
        ({"name": "Summer", "created_at": CREATED, "on_home": True}, True),
        # written at version 1 outright
        ({"name": "Summer", "created_at": CREATED, "schema_version": 1}, False),
    ],
)
async def test_a_folder_in_an_old_shape_is_brought_to_version_2(old, on_home):
    await db.folders.insert_one(dict(old))

    await upgrades.folders_to_2()

    assert await stored("folders", "Summer") == {
        "schema_version": 2,
        "name": "Summer",
        "created_at": CREATED,
        "on_home": on_home,
    }


async def test_an_upgraded_folder_is_read_like_any_other(admin):
    await db.folders.insert_one({"name": "Summer", "created_at": CREATED})
    await upgrades.run()
    folder = await db.folders.find_one()

    detail = await admin.get(f"/folders/{folder['_id']}")

    assert detail.status_code == 200
    assert detail.json()["name"] == "Summer"


async def to_folder_version_2(folder_id: str, on_home: bool):
    """Put a folder back in the shape folders had at version 2.

    That is: saying itself whether it is on the home page.
    """
    await db.folders.update_one(
        {"_id": ObjectId(folder_id)},
        {"$set": {"schema_version": 2, "on_home": on_home}},
    )


async def test_a_folder_that_was_on_the_home_page_leaves_a_link_on_top_of_it(
    visitor, summer
):
    await to_folder_version_2(summer["id"], on_home=True)

    await upgrades.run()

    # the folder no longer says anything about the home page
    assert await stored("folders", "Summer") == {
        "schema_version": 3,
        "name": "Summer",
        "created_at": (await db.folders.find_one())["created_at"],
    }
    # and anyone still finds its photos there, free, as before
    [album] = (await visitor.get("/storefront")).json()["albums"]
    assert album == album | {
        "title": "Summer",
        "monetized": False,
        "on_top": True,
        "photo_count": 3,
        "free_count": 3,
    }
    gallery = await visitor.get(f"/s/{album['token']}")
    assert [photo["filename"] for photo in gallery.json()["photos"]] == [
        "a.jpg",
        "b.jpg",
        "c.jpg",
    ]
    share = await db.shares.find_one()
    assert (share["expires_at"], share["schema_version"]) == (None, versions.SHARES)


async def test_a_folder_that_was_off_the_home_page_leaves_no_link(summer):
    await to_folder_version_2(summer["id"], on_home=False)

    await upgrades.run()

    assert "on_home" not in await db.folders.find_one()
    assert await db.shares.count_documents({}) == 0


async def test_a_folder_on_the_home_page_with_no_stored_photo_leaves_no_link(
    create_folder,
):
    folder = await create_folder("Summer")
    await to_folder_version_2(folder["id"], on_home=True)

    await upgrades.run()

    assert (await db.folders.find_one())["schema_version"] == 3
    assert await db.shares.count_documents({}) == 0


async def test_the_link_of_a_folder_goes_under_a_link_already_on_top(
    visitor, summer, create_folder, store_photo, create_share
):
    winter = await create_folder("Winter")
    await store_photo(winter["id"])
    on_top = await create_share(winter["id"], on_home=True, on_top=True)
    await to_folder_version_2(summer["id"], on_home=True)

    await upgrades.run()

    albums = (await visitor.get("/storefront")).json()["albums"]
    assert [(album["title"], album["on_top"]) for album in albums] == [
        ("Winter", True),
        ("Summer", False),
    ]
    assert albums[0]["token"] == on_top["token"]


async def test_upgrading_a_folder_again_does_not_leave_a_second_link(summer):
    await to_folder_version_2(summer["id"], on_home=True)
    await upgrades.run()
    # as if the first run had stopped right before marking the folder
    await to_folder_version_2(summer["id"], on_home=True)

    await upgrades.run()

    assert await db.shares.count_documents({}) == 1
    assert (await db.shares.find_one())["on_top"] is True


async def test_upgrading_twice_changes_nothing_the_second_time():
    await db.folders.insert_one({"name": "Summer", "created_at": CREATED})
    await upgrades.run()
    once = await stored("folders", "Summer")

    await upgrades.run()

    assert await stored("folders", "Summer") == once


async def test_a_folder_already_at_the_current_version_is_left_alone(create_folder):
    await create_folder("Summer")
    before = await stored("folders", "Summer")

    await upgrades.run()

    assert await stored("folders", "Summer") == before


async def to_version_1(photo_id: str):
    """Put a stored photo back in the shape photos had at version 1.

    That is: no protected files in the bucket, no tint and no version.
    """
    storage.delete_many(
        [storage.protected_thumb_key(photo_id), storage.protected_preview_key(photo_id)]
    )
    await db.photos.update_one(
        {"_id": ObjectId(photo_id)}, {"$unset": {"tint": "", "schema_version": ""}}
    )


async def photo_stored(photo_id: str) -> dict:
    return await db.photos.find_one({"_id": ObjectId(photo_id)})


def file_of(key: str) -> bytes:
    file = io.BytesIO()
    storage.download(key, file)
    return file.getvalue()


async def test_an_old_photo_gets_its_protected_versions_and_its_tint(
    create_folder, store_photo
):
    folder = await create_folder("Summer")
    photo = await store_photo(folder["id"], "wide.jpg", jpeg(2000, 1000))
    await to_version_1(photo["id"])
    clean = file_of(storage.preview_key(photo["id"]))
    assert len(stored_keys()) == 3

    await upgrades.run()

    upgraded = await photo_stored(photo["id"])
    assert upgraded["schema_version"] == 2
    assert (upgraded["tint"]["width"], upgraded["tint"]["height"]) == (40, 20)
    assert stored_image(storage.protected_thumb_key(photo["id"])).size == (240, 120)
    assert stored_image(storage.protected_preview_key(photo["id"])).size == (600, 300)
    # what it already had is untouched
    assert file_of(storage.preview_key(photo["id"])) == clean
    assert len(stored_keys()) == FILES_PER_PHOTO


async def test_an_old_photo_shot_sideways_is_protected_upright(
    create_folder, store_photo
):
    folder = await create_folder("Summer")
    photo = await store_photo(folder["id"], "p.jpg", jpeg(64, 48, orientation=6))
    await to_version_1(photo["id"])

    await upgrades.run()

    assert stored_image(storage.protected_preview_key(photo["id"])).size == (48, 64)


async def test_an_old_photo_still_waiting_for_its_file_gets_only_the_version(
    admin, create_folder
):
    folder = await create_folder("Summer")
    photo_id = await register_photo(admin, folder["id"])
    await db.photos.update_one(
        {"_id": ObjectId(photo_id)}, {"$unset": {"schema_version": ""}}
    )

    await upgrades.run()

    upgraded = await photo_stored(photo_id)
    assert upgraded["schema_version"] == 2
    assert "tint" not in upgraded
    assert stored_keys() == []
    # and it is processed like any new photo once its file arrives
    send_file(photo_id, jpeg())
    assert (await admin.post(f"/photos/{photo_id}/complete")).status_code == 200
    assert "tint" in await photo_stored(photo_id)
    assert len(stored_keys()) == FILES_PER_PHOTO


async def test_an_upgraded_photo_is_not_built_again(create_folder, store_photo):
    folder = await create_folder("Summer")
    photo = await store_photo(folder["id"])
    await to_version_1(photo["id"])
    await upgrades.run()
    built = file_of(storage.protected_preview_key(photo["id"]))

    await upgrades.run()

    # building it again would have laid the mark differently
    assert file_of(storage.protected_preview_key(photo["id"])) == built


async def test_an_upgrade_that_stops_halfway_carries_on_where_it_was(
    create_folder, store_photo
):
    folder = await create_folder("Summer")
    done = await store_photo(folder["id"], "a.jpg")
    broken = await store_photo(folder["id"], "b.jpg")
    pending = await store_photo(folder["id"], "c.jpg")
    for photo in (done, broken, pending):
        await to_version_1(photo["id"])
    # the original of the second photo is gone: it cannot be upgraded
    original = file_of(storage.original_key(broken["id"]))
    storage.delete(storage.original_key(broken["id"]))

    with pytest.raises(Exception):
        await upgrades.run()

    assert (await photo_stored(done["id"]))["schema_version"] == 2
    assert "schema_version" not in await photo_stored(broken["id"])
    built = file_of(storage.protected_preview_key(done["id"]))

    # once what stopped it is put right, a new run finishes the rest
    storage.put(storage.original_key(broken["id"]), io.BytesIO(original), "image/jpeg")
    await upgrades.run()

    for photo in (done, broken, pending):
        assert (await photo_stored(photo["id"]))["schema_version"] == 2
    # without doing again what was already done
    assert file_of(storage.protected_preview_key(done["id"])) == built


FOLDER_ID = ObjectId("0123456789abcdef01234567")
PHOTO_ID = ObjectId("0123456789abcdef01234568")


@pytest.mark.parametrize(
    ("old", "photo_ids"),
    [
        # from before a link could be limited to some photos
        ({}, None),
        # from before versions were written, whole folder and selection
        ({"photo_ids": None}, None),
        ({"photo_ids": [PHOTO_ID]}, [PHOTO_ID]),
        # written at version 1 outright
        ({"photo_ids": None, "schema_version": 1}, None),
    ],
)
async def test_a_link_in_an_old_shape_is_brought_to_version_2(old, photo_ids):
    base = {
        "folder_id": FOLDER_ID,
        "token": "an-old-token",
        "expires_at": None,
        "created_at": CREATED,
    }
    await db.shares.insert_one(base | old)

    await upgrades.shares_to_2()

    assert await db.shares.find_one({}, {"_id": 0}) == base | {
        "schema_version": 2,
        "photo_ids": photo_ids,
        # a link made before links could be monetized stays as free as it was
        "monetized": False,
    }


async def test_an_upgraded_link_still_opens_its_folder(
    visitor, create_folder, store_photo, create_share
):
    folder = await create_folder("Summer")
    await store_photo(folder["id"])
    share = await create_share(folder["id"])
    # back to the shape links had at version 1
    await db.shares.update_one(
        {"_id": ObjectId(share["id"])},
        {"$unset": {"monetized": "", "photo_ids": "", "schema_version": ""}},
    )

    await upgrades.run()

    gallery = await visitor.get(f"/s/{share['token']}")
    assert gallery.status_code == 200
    assert gallery.json()["monetized"] is False
    assert len(gallery.json()["photos"]) == 1


async def to_version_2(share_id: str, photo_ids: list[ObjectId] | None):
    """Put a link back in the shape links had at version 2.

    That is: showing the given photos, or its whole folder when given None,
    and with no cover, no title, no event and no place on the home page.
    """
    new = ("cover_ids", "title", "event_date", "place", "on_home", "on_top")
    await db.shares.update_one(
        {"_id": ObjectId(share_id)},
        {
            "$set": {"schema_version": 2, "photo_ids": photo_ids},
            "$unset": dict.fromkeys(new, ""),
        },
    )


async def test_an_old_link_to_a_whole_folder_keeps_the_photos_it_holds_now(
    visitor, summer, create_share, store_photo
):
    share = await create_share(summer["id"])
    as_created = await db.shares.find_one()
    await to_version_2(share["id"], None)

    await upgrades.run()

    # the three photos of the folder, and everything else plain
    assert await db.shares.find_one() == as_created
    # a photo that arrives afterwards is not one of them
    await store_photo(summer["id"], "d.jpg")
    gallery = (await visitor.get(f"/s/{share['token']}")).json()
    assert [photo["filename"] for photo in gallery["photos"]] == [
        "a.jpg",
        "b.jpg",
        "c.jpg",
    ]


async def test_an_old_link_to_some_photos_keeps_exactly_those(summer, create_share):
    chosen = summer["photos"]["b.jpg"]["id"]
    share = await create_share(summer["id"], photo_ids=[chosen])
    as_created = await db.shares.find_one()
    await to_version_2(share["id"], [ObjectId(chosen)])

    await upgrades.run()

    assert await db.shares.find_one() == as_created
    assert as_created["photo_ids"] == [ObjectId(chosen)]


async def test_an_old_link_whose_folder_holds_no_photo_is_deleted(
    summer, create_share, create_folder
):
    empty = await create_folder("Winter")
    kept = await create_share(summer["id"])
    await to_version_2(kept["id"], None)
    await db.shares.insert_one(
        {
            "schema_version": 2,
            "folder_id": ObjectId(empty["id"]),
            "token": "an-old-token",
            "expires_at": None,
            "photo_ids": None,
            "monetized": False,
            "created_at": CREATED,
        }
    )

    await upgrades.run()

    # it would show nothing; the link with photos is still there
    assert [share["token"] async for share in db.shares.find()] == [kept["token"]]


async def test_an_upgraded_link_is_not_touched_again(admin, summer, create_share):
    share = await create_share(summer["id"])
    await to_version_2(share["id"], None)
    await upgrades.run()
    # what the admin sets on it afterwards: a second pass would wipe it
    cover = [summer["photos"]["a.jpg"]["id"]]
    asked = {"title": "Final sub 15", "cover_ids": cover, "on_home": True}
    await admin.put(f"/shares/{share['id']}", json=asked)
    set_by_the_admin = await db.shares.find_one()

    await upgrades.run()

    assert await db.shares.find_one() == set_by_the_admin
    assert set_by_the_admin["title"] == "Final sub 15"
