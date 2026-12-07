import asyncio
from datetime import datetime, timezone

from bson import ObjectId
from pymongo import ReturnDocument

from app.core.database import db
from app.schemas.folders import CoverPhoto, FolderOut
from app.services import photos, shares, storage

# photos shown for a folder in the folder list
COVER_PHOTOS = 6


class NameTaken(Exception):
    """Another folder already has this name."""


async def to_out(folder: dict) -> FolderOut:
    """Shape a folder, with the summary of its photos and share links."""
    # ponytail: three queries per folder, turn into aggregations over all
    # folders at once if the folder list gets slow
    photo_count, cover, valid_shares = await asyncio.gather(
        photos.count_ready(folder["_id"]),
        photos.first_ready(folder["_id"], COVER_PHOTOS),
        shares.list_valid(folder["_id"]),
    )
    return FolderOut(
        id=str(folder["_id"]),
        name=folder["name"],
        # folders stored before this field existed do not carry it
        on_home=folder.get("on_home", False),
        created_at=folder["created_at"],
        photo_count=photo_count,
        cover=[
            CoverPhoto(
                id=str(photo["_id"]),
                width=photo["width"],
                height=photo["height"],
                thumb_url=storage.read_url(storage.thumb_key(photo["_id"])),
            )
            for photo in cover
        ],
        shares=[shares.to_out(share) for share in valid_shares],
    )


async def _free_name(name: str) -> str:
    """Return name, or name with the first free " (n)" added when it is taken."""
    taken = set(await db.folders.distinct("name"))
    if name not in taken:
        return name
    n = 2
    while f"{name} ({n})" in taken:
        n += 1
    return f"{name} ({n})"


async def create(name: str) -> dict:
    """Create a folder, numbering its name when another folder has it."""
    folder = {
        "name": await _free_name(name),
        "on_home": False,
        "created_at": datetime.now(timezone.utc),
    }
    await db.folders.insert_one(folder)
    return folder


async def list_all() -> list[dict]:
    """List the folders that hold a stored photo, newest first.

    A folder whose first photo is still being uploaded is left out: empty
    folders do not exist.
    """
    with_photos = await db.photos.distinct("folder_id", {"ready": True})
    listed = db.folders.find({"_id": {"$in": with_photos}})
    return await listed.sort("created_at", -1).to_list()


async def get(folder_id: ObjectId) -> dict | None:
    return await db.folders.find_one({"_id": folder_id})


async def rename(folder_id: ObjectId, name: str) -> dict | None:
    """Rename a folder. Returns None when the folder does not exist.

    Raises NameTaken when another folder already has that name.
    """
    if await db.folders.find_one({"name": name, "_id": {"$ne": folder_id}}):
        raise NameTaken
    return await db.folders.find_one_and_update(
        {"_id": folder_id},
        {"$set": {"name": name}},
        return_document=ReturnDocument.AFTER,
    )


async def delete(folder_id: ObjectId) -> bool:
    """Delete a folder together with its photos and its share links.

    Returns False when the folder did not exist.
    """
    if not await get(folder_id):
        return False
    await photos.delete_all(folder_id)
    await shares.delete_all(folder_id)
    await db.folders.delete_one({"_id": folder_id})
    return True


async def delete_if_empty(folder_id: ObjectId) -> bool:
    """Delete a folder left without photos: empty folders do not exist.

    Returns whether it was deleted.
    """
    if await photos.count_all(folder_id) > 0:
        return False
    return await delete(folder_id)


async def sweep_abandoned():
    """Delete what interrupted uploads left behind.

    That is the photos whose upload never finished, and the folders that
    ended up without any photo.
    """
    await photos.delete_abandoned()
    # ponytail: one count per old folder, turn into an aggregation if the
    # number of folders makes the sweep slow
    old = db.folders.find({"created_at": {"$lt": photos.abandoned_before()}})
    for folder in await old.to_list():
        await delete_if_empty(folder["_id"])


async def get_home() -> dict | None:
    """Return the folder shown on the public home page, if any."""
    return await db.folders.find_one({"on_home": True})


async def set_home(folder_id: ObjectId, on_home: bool) -> dict | None:
    """Put a folder on the home page or take it off.

    Only one folder is on the home page at a time: putting one there takes
    the previous one off. Returns None when the folder does not exist.
    """
    if on_home:
        await db.folders.update_many(
            {"on_home": True, "_id": {"$ne": folder_id}}, {"$set": {"on_home": False}}
        )
    return await db.folders.find_one_and_update(
        {"_id": folder_id},
        {"$set": {"on_home": on_home}},
        return_document=ReturnDocument.AFTER,
    )
