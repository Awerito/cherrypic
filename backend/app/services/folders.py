from datetime import datetime, timezone

from bson import ObjectId
from pymongo import ReturnDocument

from app.core.database import db
from app.schemas.folders import FolderOut
from app.services import photos, shares


def to_out(folder: dict) -> FolderOut:
    return FolderOut(
        id=str(folder["_id"]),
        name=folder["name"],
        # folders stored before this field existed do not carry it
        on_home=folder.get("on_home", False),
        created_at=folder["created_at"],
    )


async def create(name: str) -> dict:
    folder = {
        "name": name,
        "on_home": False,
        "created_at": datetime.now(timezone.utc),
    }
    await db.folders.insert_one(folder)
    return folder


async def list_all() -> list[dict]:
    """List every folder, newest first."""
    return await db.folders.find().sort("created_at", -1).to_list()


async def get(folder_id: ObjectId) -> dict | None:
    return await db.folders.find_one({"_id": folder_id})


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
