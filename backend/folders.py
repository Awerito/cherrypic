from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

import storage
from auth import require_admin
from db import db, object_id

router = APIRouter(prefix="/api", dependencies=[Depends(require_admin)])


def folder_out(folder: dict) -> dict:
    """Shape a folder document for the API."""
    return {
        "id": str(folder["_id"]),
        "name": folder["name"],
        "created_at": folder["created_at"],
    }


class NewFolder(BaseModel):
    name: str = Field(min_length=1, max_length=200)


@router.post("/folders")
async def create_folder(body: NewFolder):
    folder = {"name": body.name, "created_at": datetime.now(timezone.utc)}
    await db.folders.insert_one(folder)
    return folder_out(folder)


@router.get("/folders")
async def list_folders():
    """List every folder, newest first."""
    folders = db.folders.find().sort("created_at", -1)
    return [folder_out(folder) async for folder in folders]


class NewPhoto(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    content_type: str = Field(pattern=r"^image/")


@router.post("/folders/{folder_id}/photos")
async def create_photo(folder_id: str, body: NewPhoto):
    """Register a photo and return the URL the browser uploads its file to."""
    folder = object_id(folder_id)
    if not await db.folders.find_one({"_id": folder}):
        raise HTTPException(404)
    photo = {
        "folder_id": folder,
        "filename": body.filename,
        "content_type": body.content_type,
        # set once the uploaded file has been processed
        "ready": False,
        "created_at": datetime.now(timezone.utc),
    }
    await db.photos.insert_one(photo)
    return {
        "id": str(photo["_id"]),
        "upload_url": storage.upload_url(
            storage.original_key(photo["_id"]), body.content_type
        ),
    }
