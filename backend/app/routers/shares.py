from fastapi import APIRouter, Depends, HTTPException

from app.core.security import require_admin
from app.routers.ids import object_id
from app.schemas.shares import ShareCreate, ShareMonetization, ShareOut
from app.services import folders, photos, shares

router = APIRouter(dependencies=[Depends(require_admin)])


@router.post("/folders/{folder_id}/shares")
async def create_share(folder_id: str, body: ShareCreate) -> ShareOut:
    """Create a link to the folder, or to only the photos named in the body."""
    folder = await folders.get(object_id(folder_id))
    if not folder:
        raise HTTPException(404)
    limited_to = None
    if body.photo_ids is not None:
        chosen = [object_id(photo_id) for photo_id in body.photo_ids]
        found = await photos.find_ready(folder["_id"], chosen)
        if not found:
            raise HTTPException(422, "none of the photos belongs to the folder")
        limited_to = [photo["_id"] for photo in found]
    share = await shares.create(
        folder["_id"], body.expires_at, limited_to, body.monetized
    )
    return shares.to_out(share)


@router.get("/folders/{folder_id}/shares")
async def list_shares(folder_id: str) -> list[ShareOut]:
    valid = await shares.list_valid(object_id(folder_id))
    return [shares.to_out(share) for share in valid]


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
