import asyncio
from datetime import datetime, timedelta, timezone
from tempfile import TemporaryFile

from botocore.exceptions import ClientError
from bson import ObjectId

from app.core import clock, versions
from app.core.database import db
from app.schemas.photos import GalleryPhoto, PhotoOut, PhotoUpload
from app.services import resizer, shares, storage

# a photo is registered right before its file is sent, and the upload URL
# lasts storage.URL_TTL (1 hour): one still unprocessed after this long will
# never finish
ABANDONED_AFTER = timedelta(hours=2)


class UploadMissing(Exception):
    """The browser never uploaded the file of this photo."""


class NotAnImage(Exception):
    """The uploaded file cannot be decoded as an image."""


def to_out(photo: dict) -> PhotoOut:
    """Shape a processed photo for the admin, who always sees it clean."""
    return PhotoOut(
        id=str(photo["_id"]),
        filename=photo["filename"],
        width=photo["width"],
        height=photo["height"],
        thumb_url=storage.read_url(storage.thumb_key(photo["_id"])),
        preview_url=storage.read_url(storage.preview_key(photo["_id"])),
    )


def to_visitor(photo: dict, url_ttl: int, monetized: bool) -> GalleryPhoto:
    """Shape a processed photo for a visitor, with URLs valid for url_ttl seconds.

    When monetized, the URLs lead to the watermarked versions and the tint
    goes along. The clean versions are then not named anywhere.
    """
    thumb = storage.protected_thumb_key if monetized else storage.thumb_key
    preview = storage.protected_preview_key if monetized else storage.preview_key
    return GalleryPhoto(
        id=str(photo["_id"]),
        filename=photo["filename"],
        width=photo["width"],
        height=photo["height"],
        thumb_url=storage.read_url(thumb(photo["_id"]), url_ttl),
        preview_url=storage.read_url(preview(photo["_id"]), url_ttl),
        tint=photo["tint"] if monetized else None,
    )


async def register(
    folder_id: ObjectId, filename: str, content_type: str
) -> PhotoUpload:
    """Record a photo and presign the upload of its file."""
    photo = {
        "schema_version": versions.PHOTOS,
        "folder_id": folder_id,
        "filename": filename,
        "content_type": content_type,
        # set once the uploaded file has been processed
        "ready": False,
        "created_at": clock.now(),
    }
    await db.photos.insert_one(photo)
    key = storage.original_key(photo["_id"])
    return PhotoUpload(
        id=str(photo["_id"]), upload_url=storage.upload_url(key, content_type)
    )


async def get(photo_id: ObjectId) -> dict | None:
    return await db.photos.find_one({"_id": photo_id})


def _store_protected(photo_id: ObjectId, protected: resizer.Protected):
    storage.put(storage.protected_thumb_key(photo_id), protected.thumb, "image/webp")
    storage.put(
        storage.protected_preview_key(photo_id), protected.preview, "image/webp"
    )


def _store_derivatives(photo_id: ObjectId) -> dict:
    """Store every derivative of an uploaded original.

    Returns the fields they give the photo: its size and its tint.
    """
    with TemporaryFile() as original:
        storage.download(storage.original_key(photo_id), original)
        original.seek(0)
        made = resizer.derivatives(original)
    storage.put(storage.thumb_key(photo_id), made.thumb, "image/webp")
    storage.put(storage.preview_key(photo_id), made.preview, "image/webp")
    _store_protected(photo_id, made.protected)
    return {"width": made.width, "height": made.height, "tint": made.protected.tint}


def protect(photo_id: ObjectId) -> dict:
    """Store the protected derivatives of a photo from its original.

    Returns its tint.
    """
    with TemporaryFile() as original:
        storage.download(storage.original_key(photo_id), original)
        original.seek(0)
        made = resizer.protected(original)
    _store_protected(photo_id, made)
    return made.tint


async def complete(photo: dict) -> dict:
    """Process a photo whose file has been uploaded and mark it ready.

    Raises UploadMissing when there is no file, and NotAnImage, after
    discarding the photo, when the file is not an image.
    """
    # ponytail: processed inside the request, move to a job queue if large
    # uploads start hitting request timeouts
    try:
        fields = await asyncio.to_thread(_store_derivatives, photo["_id"])
    except ClientError:
        raise UploadMissing
    except OSError:
        await asyncio.to_thread(storage.delete, storage.original_key(photo["_id"]))
        await db.photos.delete_one({"_id": photo["_id"]})
        raise NotAnImage
    processed = fields | {"ready": True}
    await db.photos.update_one({"_id": photo["_id"]}, {"$set": processed})
    return photo | processed


async def _remove(photos: list[dict]):
    """Delete photos from storage and from the database."""
    keys = [
        key(photo["_id"])
        for photo in photos
        for key in (
            storage.original_key,
            storage.thumb_key,
            storage.preview_key,
            storage.protected_thumb_key,
            storage.protected_preview_key,
        )
    ]
    ids = [photo["_id"] for photo in photos]
    await asyncio.to_thread(storage.delete_many, keys)
    await db.photos.delete_many({"_id": {"$in": ids}})
    await shares.forget_photos(ids)


def abandoned_before() -> datetime:
    """Return the time before which an unfinished upload counts as abandoned."""
    return datetime.now(timezone.utc) - ABANDONED_AFTER


async def delete_abandoned():
    """Delete the photos whose upload was started and never finished."""
    stale = db.photos.find({"ready": False, "created_at": {"$lt": abandoned_before()}})
    await _remove(await stale.to_list())


async def delete_all(folder_id: ObjectId):
    """Delete every photo of a folder, processed or not."""
    await _remove(await db.photos.find({"folder_id": folder_id}).to_list())


async def delete_selected(folder_id: ObjectId, photo_ids: list[ObjectId]):
    """Delete the given photos, skipping any that is not in the folder."""
    selected = db.photos.find({"_id": {"$in": photo_ids}, "folder_id": folder_id})
    await _remove(await selected.to_list())


async def count_all(folder_id: ObjectId) -> int:
    """Count the photos of a folder, including those still being uploaded."""
    return await db.photos.count_documents({"folder_id": folder_id})


async def count_ready(folder_id: ObjectId) -> int:
    return await db.photos.count_documents({"folder_id": folder_id, "ready": True})


async def first_ready(folder_id: ObjectId, limit: int) -> list[dict]:
    """List the first processed photos of a folder by filename."""
    photos = db.photos.find({"folder_id": folder_id, "ready": True})
    return await photos.sort("filename", 1).limit(limit).to_list()


async def list_ready(folder_id: ObjectId) -> list[dict]:
    """List the processed photos of a folder, ordered by filename."""
    photos = db.photos.find({"folder_id": folder_id, "ready": True})
    return await photos.sort("filename", 1).to_list()


async def find_ready(folder_id: ObjectId, photo_ids: list[ObjectId]) -> list[dict]:
    """Find the given photos, ordered by filename.

    Skips any that is not a ready photo of the folder.
    """
    photos = db.photos.find(
        {"_id": {"$in": photo_ids}, "folder_id": folder_id, "ready": True}
    )
    return await photos.sort("filename", 1).to_list()
