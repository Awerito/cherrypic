import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import AwareDatetime, BaseModel

import storage
from auth import require_admin
from db import db, object_id
from folders import folder_photos

admin = APIRouter(prefix="/api", dependencies=[Depends(require_admin)])
# reachable by anyone holding a share token
public = APIRouter(prefix="/api/s")

# seconds a browser may reuse a gallery listing, so a reload finds the same
# image URLs and serves the images from its cache
GALLERY_CACHE = 600


def not_expired() -> dict:
    """Mongo filter matching shares that are still valid right now."""
    now = datetime.now(timezone.utc)
    return {"$or": [{"expires_at": None}, {"expires_at": {"$gt": now}}]}


def share_out(share: dict) -> dict:
    """Shape a share document for the API."""
    return {
        "id": str(share["_id"]),
        "token": share["token"],
        "expires_at": share["expires_at"],
        "created_at": share["created_at"],
    }


class NewShare(BaseModel):
    # None: the link never expires
    expires_at: AwareDatetime | None = None


@admin.post("/folders/{folder_id}/shares")
async def create_share(folder_id: str, body: NewShare):
    """Create a link that gives access to a folder until it expires."""
    folder = object_id(folder_id)
    if not await db.folders.find_one({"_id": folder}):
        raise HTTPException(404)
    now = datetime.now(timezone.utc)
    if body.expires_at and body.expires_at <= now:
        raise HTTPException(422, "expires_at must be in the future")
    share = {
        "folder_id": folder,
        # 128 random bits: the token is the only secret protecting the folder
        "token": secrets.token_urlsafe(16),
        "expires_at": body.expires_at,
        "created_at": now,
    }
    await db.shares.insert_one(share)
    return share_out(share)


@admin.get("/folders/{folder_id}/shares")
async def list_shares(folder_id: str):
    """List the valid links of a folder, newest first."""
    shares = db.shares.find({"folder_id": object_id(folder_id)} | not_expired())
    return [share_out(share) async for share in shares.sort("created_at", -1)]


@admin.delete("/shares/{share_id}", status_code=204)
async def revoke_share(share_id: str):
    result = await db.shares.delete_one({"_id": object_id(share_id)})
    if not result.deleted_count:
        raise HTTPException(404)


@public.get("/{token}")
async def get_gallery(token: str, response: Response):
    """Return the folder behind a valid share link."""
    share = await db.shares.find_one({"token": token} | not_expired())
    if not share:
        raise HTTPException(404)
    folder = await db.folders.find_one({"_id": share["folder_id"]})

    # nothing handed out may outlive the link
    lifetime = storage.URL_TTL
    if share["expires_at"]:
        remaining = share["expires_at"] - datetime.now(timezone.utc)
        lifetime = min(lifetime, int(remaining.total_seconds()))
    cache = min(GALLERY_CACHE, lifetime)
    response.headers["Cache-Control"] = f"private, max-age={cache}"
    return {
        "name": folder["name"],
        "expires_at": share["expires_at"],
        "photos": await folder_photos(folder["_id"], lifetime),
    }
