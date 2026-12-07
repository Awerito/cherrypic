import asyncio

from app.core import versions
from app.core.database import db
from app.services import photos


async def folders_to_2():
    """Make every folder say outright whether it is on the home page."""
    old = versions.at(1)
    await db.folders.update_many(
        old | {"on_home": {"$exists": False}}, {"$set": {"on_home": False}}
    )
    await db.folders.update_many(old, {"$set": {"schema_version": 2}})


async def photos_to_2():
    """Give every stored photo its protected versions and its tint.

    A photo whose file never arrived has nothing to build them from yet: it
    gets them when it is processed, like any new one.
    """
    for photo in await db.photos.find(versions.at(1)).to_list():
        fields = {"schema_version": 2}
        if photo["ready"]:
            fields["tint"] = await asyncio.to_thread(photos.protect, photo["_id"])
        await db.photos.update_one({"_id": photo["_id"]}, {"$set": fields})


async def shares_to_2():
    """Make every link say what it covers and that it is not monetized."""
    old = versions.at(1)
    await db.shares.update_many(
        old | {"photo_ids": {"$exists": False}}, {"$set": {"photo_ids": None}}
    )
    await db.shares.update_many(
        old, {"$set": {"monetized": False, "schema_version": 2}}
    )


async def shares_to_3():
    """Fix the photos of every link, and give it its cover and home settings.

    A link to a whole folder keeps the photos the folder holds right now. A
    link that ends up showing no photo is deleted, as any such link is.
    """
    for share in await db.shares.find(versions.at(2)).to_list():
        photo_ids = share["photo_ids"]
        if photo_ids is None:
            ready = await photos.list_ready(share["folder_id"])
            photo_ids = [photo["_id"] for photo in ready]
        if not photo_ids:
            await db.shares.delete_one({"_id": share["_id"]})
            continue
        fields = {
            "schema_version": 3,
            "photo_ids": photo_ids,
            "cover_ids": [],
            "title": "",
            "event_date": None,
            "place": "",
            "on_home": False,
            "on_top": False,
        }
        await db.shares.update_one({"_id": share["_id"]}, {"$set": fields})


# the upgrade that takes a collection from a version to the next one. Each
# marks a document with its new version together with the change, so one that
# stops halfway carries on from where it was when it runs again
STEPS = {
    ("folders", 1): folders_to_2,
    ("photos", 1): photos_to_2,
    ("shares", 1): shares_to_2,
    ("shares", 2): shares_to_3,
}

CURRENT = {
    "folders": versions.FOLDERS,
    "photos": versions.PHOTOS,
    "shares": versions.SHARES,
    "announcements": versions.ANNOUNCEMENTS,
}


async def run():
    """Bring every stored document up to the current version of its collection."""
    for collection, current in CURRENT.items():
        for version in range(1, current):
            await STEPS[collection, version]()
