from datetime import datetime, timezone

from bson import ObjectId

from app.core.database import db
from app.schemas.folders import FolderOut


def to_out(folder: dict) -> FolderOut:
    return FolderOut(
        id=str(folder["_id"]), name=folder["name"], created_at=folder["created_at"]
    )


async def create(name: str) -> dict:
    folder = {"name": name, "created_at": datetime.now(timezone.utc)}
    await db.folders.insert_one(folder)
    return folder


async def list_all() -> list[dict]:
    """List every folder, newest first."""
    return await db.folders.find().sort("created_at", -1).to_list()


async def get(folder_id: ObjectId) -> dict | None:
    return await db.folders.find_one({"_id": folder_id})
