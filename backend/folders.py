import asyncio
from datetime import datetime, timezone
from tempfile import TemporaryFile

from botocore.exceptions import ClientError
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

import images
import storage
from auth import require_admin
from db import db, object_id

router = APIRouter(prefix="/api", dependencies=[Depends(require_admin)])


def photo_out(photo: dict, url_ttl: int = storage.URL_TTL) -> dict:
    """Shape a processed photo for the API.

    Its image URLs stop working after url_ttl seconds.
    """
    return {
        "id": str(photo["_id"]),
        "filename": photo["filename"],
        "width": photo["width"],
        "height": photo["height"],
        "thumb_url": storage.read_url(storage.thumb_key(photo["_id"]), url_ttl),
        "preview_url": storage.read_url(storage.preview_key(photo["_id"]), url_ttl),
    }


async def folder_photos(folder_id, url_ttl: int = storage.URL_TTL) -> list[dict]:
    """List the processed photos of a folder, ordered by filename."""
    photos = db.photos.find({"folder_id": folder_id, "ready": True}).sort("filename", 1)
    return [photo_out(photo, url_ttl) async for photo in photos]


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


@router.get("/folders/{folder_id}")
async def get_folder(folder_id: str):
    folder = await db.folders.find_one({"_id": object_id(folder_id)})
    if not folder:
        raise HTTPException(404)
    return folder_out(folder) | {"photos": await folder_photos(folder["_id"])}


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


def process_upload(photo_id) -> tuple[int, int]:
    """Store the thumbnail and preview of an uploaded original.

    Returns the width and height of the original.
    """
    with TemporaryFile() as original:
        storage.download(storage.original_key(photo_id), original)
        original.seek(0)
        thumb, preview, width, height = images.derivatives(original)
    storage.put(storage.thumb_key(photo_id), thumb, "image/webp")
    storage.put(storage.preview_key(photo_id), preview, "image/webp")
    return width, height


@router.post("/photos/{photo_id}/complete")
async def complete_photo(photo_id: str):
    """Process a photo once the browser has finished uploading its file."""
    photo = await db.photos.find_one({"_id": object_id(photo_id)})
    if not photo:
        raise HTTPException(404)
    # ponytail: processed inside the request, move to a job queue if large
    # uploads start hitting request timeouts
    try:
        width, height = await asyncio.to_thread(process_upload, photo["_id"])
    except ClientError:
        raise HTTPException(409, "file not uploaded")
    except OSError:
        # the upload is not an image: drop it
        await asyncio.to_thread(storage.delete, storage.original_key(photo["_id"]))
        await db.photos.delete_one({"_id": photo["_id"]})
        raise HTTPException(422, "not an image")
    processed = {"width": width, "height": height, "ready": True}
    await db.photos.update_one({"_id": photo["_id"]}, {"$set": processed})
    return photo_out(photo | processed)
