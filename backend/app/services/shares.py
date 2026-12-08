import secrets
from datetime import datetime, timezone

from bson import ObjectId
from pymongo import ReturnDocument

from app.core import clock, versions
from app.core.database import db
from app.schemas.shares import ShareIn, ShareOut
from app.services import storage

# photos that stand for a link that has no cover
FIRST_PHOTOS = 4


def to_out(share: dict) -> ShareOut:
    return ShareOut(
        id=str(share["_id"]),
        token=share["token"],
        expires_at=share["expires_at"],
        photo_ids=[str(id) for id in share["photo_ids"]],
        photo_count=len(share["photo_ids"]),
        cover_ids=[str(id) for id in share["cover_ids"]],
        monetized=share["monetized"],
        title=share["title"],
        event_date=share["event_date"],
        place=share["place"],
        on_home=share["on_home"],
        on_top=share["on_top"],
        created_at=share["created_at"],
    )


def _not_expired() -> dict:
    """Mongo filter matching shares that are still valid right now."""
    now = datetime.now(timezone.utc)
    return {"$or": [{"expires_at": None}, {"expires_at": {"$gt": now}}]}


def _settings(
    body: ShareIn, photo_ids: list[ObjectId], cover_ids: list[ObjectId]
) -> dict:
    """Build the fields of a link that the admin sets."""
    return {
        "expires_at": body.expires_at,
        "photo_ids": photo_ids,
        "cover_ids": cover_ids,
        "monetized": body.monetized,
        "title": body.title,
        # as text, YYYY-MM-DD: the database has no type for a day without a time
        "event_date": body.event_date and body.event_date.isoformat(),
        "place": body.place,
        "on_home": body.on_home,
        "on_top": body.on_top,
    }


async def _leave_the_top_to(share_id: ObjectId | None):
    """Take every other link off the top of the home page: only one is there."""
    await db.shares.update_many(
        {"on_top": True, "_id": {"$ne": share_id}}, {"$set": {"on_top": False}}
    )


async def create(
    folder_id: ObjectId,
    body: ShareIn,
    photo_ids: list[ObjectId],
    cover_ids: list[ObjectId],
) -> dict:
    """Create a link to some photos of a folder.

    photo_ids are the photos it shows from then on, and cover_ids the ones
    among them that stand for it.
    """
    share = {
        "schema_version": versions.SHARES,
        "folder_id": folder_id,
        # 128 random bits: the token is the only secret protecting the photos
        "token": secrets.token_urlsafe(16),
        "created_at": clock.now(),
    } | _settings(body, photo_ids, cover_ids)
    if body.on_top:
        await _leave_the_top_to(None)
    await db.shares.insert_one(share)
    return share


async def update(
    share_id: ObjectId,
    body: ShareIn,
    photo_ids: list[ObjectId],
    cover_ids: list[ObjectId],
) -> dict | None:
    """Set everything the admin sets on a link.

    Returns None when the link does not exist or has expired.
    """
    share = await db.shares.find_one_and_update(
        {"_id": share_id} | _not_expired(),
        {"$set": _settings(body, photo_ids, cover_ids)},
        return_document=ReturnDocument.AFTER,
    )
    if share and body.on_top:
        await _leave_the_top_to(share_id)
    return share


async def list_valid(folder_id: ObjectId) -> list[dict]:
    """List the valid links of a folder, newest first."""
    shares = db.shares.find({"folder_id": folder_id} | _not_expired())
    return await shares.sort("created_at", -1).to_list()


async def list_on_home() -> list[dict]:
    """List the valid links on the home page: the one on top, then newest first."""
    shares = db.shares.find({"on_home": True} | _not_expired())
    return await shares.sort([("on_top", -1), ("created_at", -1)]).to_list()


async def get(share_id: ObjectId) -> dict | None:
    """Return a link, None when it does not exist or has expired."""
    return await db.shares.find_one({"_id": share_id} | _not_expired())


async def revoke(share_id: ObjectId) -> bool:
    """Delete a link. Returns False when it did not exist."""
    result = await db.shares.delete_one({"_id": share_id})
    return result.deleted_count > 0


async def delete_all(folder_id: ObjectId):
    """Delete every link of a folder."""
    await db.shares.delete_many({"folder_id": folder_id})


async def forget_photos(deleted: list[ObjectId]):
    """Take deleted photos out of the links that show them.

    A link left with no photo at all is deleted.
    """
    gone = {"$in": deleted}
    await db.shares.update_many(
        {"photo_ids": gone}, {"$pull": {"photo_ids": gone, "cover_ids": gone}}
    )
    await db.shares.delete_many({"photo_ids": []})


async def get_valid(token: str) -> dict | None:
    return await db.shares.find_one({"token": token} | _not_expired())


def shown_cover_ids(share: dict) -> list[ObjectId]:
    """List the photos that stand for a link: its cover, or its first photos
    without one."""
    return share["cover_ids"] or share["photo_ids"][:FIRST_PHOTOS]


def free_ids(share: dict) -> list[ObjectId]:
    """List the photos of a link that a visitor gets as they are.

    All of them, unless the link is monetized: then its cover is the free
    sample, and nothing else is.
    """
    return share["cover_ids"] if share["monetized"] else share["photo_ids"]


def lifetime(share: dict) -> int:
    """Seconds that URLs handed out through a share may stay valid.

    Never longer than the share itself.
    """
    if not share["expires_at"]:
        return storage.URL_TTL
    remaining = share["expires_at"] - datetime.now(timezone.utc)
    return min(storage.URL_TTL, int(remaining.total_seconds()))
