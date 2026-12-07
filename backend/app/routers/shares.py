from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException

from app.core.security import require_admin
from app.routers.ids import object_id
from app.schemas.shares import ShareIn, ShareMonetization, ShareOut
from app.services import announcements, folders, photos, shares

router = APIRouter(dependencies=[Depends(require_admin)])


async def _photos_asked_for(
    folder_id: ObjectId, body: ShareIn
) -> tuple[list[ObjectId], list[ObjectId]]:
    """Work out the photos and the cover photos a link is asked to have.

    Both come back ordered by filename. Photos that are not stored photos of
    the folder are left out, and 422 answers a link left with none, or a cover
    photo the link does not show.
    """
    if body.photo_ids is None:
        found = await photos.list_ready(folder_id)
    else:
        asked = [object_id(photo_id) for photo_id in body.photo_ids]
        found = await photos.find_ready(folder_id, asked)
    if not found:
        raise HTTPException(422, "the link would show no photo of the folder")
    photo_ids = [photo["_id"] for photo in found]
    covers = {object_id(photo_id) for photo_id in body.cover_ids}
    if not covers <= set(photo_ids):
        raise HTTPException(422, "a cover photo is not among the photos of the link")
    return photo_ids, [photo_id for photo_id in photo_ids if photo_id in covers]


@router.post("/folders/{folder_id}/shares")
async def create_share(folder_id: str, body: ShareIn) -> ShareOut:
    """Create a link to the photos of the folder named in the body."""
    folder = await folders.get(object_id(folder_id))
    if not folder:
        raise HTTPException(404)
    photo_ids, cover_ids = await _photos_asked_for(folder["_id"], body)
    share = await shares.create(folder["_id"], body, photo_ids, cover_ids)
    if body.ends_announcement:
        await announcements.remove()
    return shares.to_out(share)


@router.get("/folders/{folder_id}/shares")
async def list_shares(folder_id: str) -> list[ShareOut]:
    valid = await shares.list_valid(object_id(folder_id))
    return [shares.to_out(share) for share in valid]


@router.put("/shares/{share_id}")
async def update_share(share_id: str, body: ShareIn) -> ShareOut:
    """Set everything the admin sets on a link, as the body has it."""
    share = await shares.get(object_id(share_id))
    if not share:
        raise HTTPException(404)
    photo_ids, cover_ids = await _photos_asked_for(share["folder_id"], body)
    updated = await shares.update(share["_id"], body, photo_ids, cover_ids)
    if not updated:
        raise HTTPException(404)
    if body.ends_announcement:
        await announcements.remove()
    return shares.to_out(updated)


@router.put("/shares/{share_id}/monetized")
async def set_share_monetized(share_id: str, body: ShareMonetization) -> ShareOut:
    """Make a link show watermarked photos without downloads, or stop it."""
    share = await shares.set_monetized(object_id(share_id), body.monetized)
    if not share:
        raise HTTPException(404)
    return shares.to_out(share)


@router.delete("/shares/{share_id}", status_code=204)
async def revoke_share(share_id: str):
    if not await shares.revoke(object_id(share_id)):
        raise HTTPException(404)
