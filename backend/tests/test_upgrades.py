from datetime import datetime, timezone

import pytest

from app.core import versions
from app.core.database import db
from app.services import upgrades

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

    await upgrades.run()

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
    assert detail.json()["on_home"] is False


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
