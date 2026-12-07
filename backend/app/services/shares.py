import secrets
from datetime import datetime, timezone

from bson import ObjectId
from pymongo import ReturnDocument

from app.core import clock, versions
from app.core.database import db
from app.schemas.shares import ShareOut
from app.services import storage


def to_out(share: dict) -> ShareOut:
    limited_to = share["photo_ids"]
    return ShareOut(
        id=str(share["_id"]),
        token=share["token"],
        expires_at=share["expires_at"],
        photo_ids=None if limited_to is None else [str(id) for id in limited_to],
        photo_count=None if limited_to is None else len(limited_to),
        monetized=share["monetized"],
        created_at=share["created_at"],
    )


def _not_expired() -> dict:
    """Mongo filter matching shares that are still valid right now."""
    now = datetime.now(timezone.utc)
    return {"$or": [{"expires_at": None}, {"expires_at": {"$gt": now}}]}


async def create(
    folder_id: ObjectId,
    expires_at: datetime | None,
    limited_to: list[ObjectId] | None,
    monetized: bool,
) -> dict:
    """Create a link to a folder, or to only some of its photos.

    limited_to names those photos, None for the whole folder. A monetized
    link shows watermarked photos and lets nothing be downloaded.
    """
    share = {
        "schema_version": versions.SHARES,
        "folder_id": folder_id,
        # 128 random bits: the token is the only secret protecting the photos
        "token": secrets.token_urlsafe(16),
        "expires_at": expires_at,
        "photo_ids": limited_to,
        "monetized": monetized,
        "created_at": clock.now(),
    }
    await db.shares.insert_one(share)
    return share


async def list_valid(folder_id: ObjectId) -> list[dict]:
    """List the valid links of a folder, newest first."""
    shares = db.shares.find({"folder_id": folder_id} | _not_expired())
    return await shares.sort("created_at", -1).to_list()


async def set_monetized(share_id: ObjectId, monetized: bool) -> dict | None:
    """Monetize a link or stop monetizing it.

    Returns None when the link does not exist or has expired.
    """
    return await db.shares.find_one_and_update(
        {"_id": share_id} | _not_expired(),
        {"$set": {"monetized": monetized}},
        return_document=ReturnDocument.AFTER,
    )


async def revoke(share_id: ObjectId) -> bool:
    """Delete a link. Returns False when it did not exist."""
    result = await db.shares.delete_one({"_id": share_id})
    return result.deleted_count > 0


async def delete_all(folder_id: ObjectId):
    """Delete every link of a folder."""
    await db.shares.delete_many({"folder_id": folder_id})


async def forget_photos(deleted: list[ObjectId]):
    """Take deleted photos out of the links limited to them.

    A link left with no photo at all is deleted.
    """
    await db.shares.update_many(
        {"photo_ids": {"$in": deleted}}, {"$pull": {"photo_ids": {"$in": deleted}}}
    )
    await db.shares.delete_many({"photo_ids": []})


async def get_valid(token: str) -> dict | None:
    return await db.shares.find_one({"token": token} | _not_expired())


def lifetime(share: dict) -> int:
    """Seconds that URLs handed out through a share may stay valid.

    Never longer than the share itself.
    """
    if not share["expires_at"]:
        return storage.URL_TTL
    remaining = share["expires_at"] - datetime.now(timezone.utc)
    return min(storage.URL_TTL, int(remaining.total_seconds()))
