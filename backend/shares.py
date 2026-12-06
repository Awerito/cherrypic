import secrets
from datetime import datetime, timezone
from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, Depends, Form, HTTPException, Response
from fastapi.responses import RedirectResponse, StreamingResponse
from pydantic import AwareDatetime, BaseModel

import archive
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
# seconds a single-photo download URL stays valid: used right away by a redirect
DOWNLOAD_URL_TTL = 60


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


async def valid_share(token: str) -> dict:
    """Find the share behind a token, answering 404 once it is gone or expired."""
    share = await db.shares.find_one({"token": token} | not_expired())
    if not share:
        raise HTTPException(404)
    return share


@public.get("/{token}")
async def get_gallery(token: str, response: Response):
    """Return the folder behind a valid share link."""
    share = await valid_share(token)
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


@public.get("/{token}/photos/{photo_id}/download")
async def download_photo(token: str, photo_id: str):
    """Send the browser to a one-minute URL that downloads the original."""
    share = await valid_share(token)
    photo = await db.photos.find_one(
        {"_id": object_id(photo_id), "folder_id": share["folder_id"], "ready": True}
    )
    if not photo:
        raise HTTPException(404)
    url = storage.download_url(
        storage.original_key(photo["_id"]), photo["filename"], DOWNLOAD_URL_TTL
    )
    return RedirectResponse(url)


@public.post("/{token}/zip")
async def download_zip(token: str, ids: Annotated[list[str], Form()]):
    """Stream a ZIP with the originals of the chosen photos."""
    share = await valid_share(token)
    chosen = [object_id(photo_id) for photo_id in ids]
    # the folder filter keeps a share from reaching photos of other folders
    photos = await db.photos.find(
        {"_id": {"$in": chosen}, "folder_id": share["folder_id"], "ready": True}
    ).to_list()
    if not photos:
        raise HTTPException(404)
    folder = await db.folders.find_one({"_id": share["folder_id"]})
    filename = quote(f"{folder['name']}.zip")
    return StreamingResponse(
        archive.zip_photos(photos),
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{filename}"},
    )
