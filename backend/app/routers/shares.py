from fastapi import APIRouter, Depends, HTTPException

from app.core.security import require_admin
from app.routers.ids import object_id
from app.schemas.shares import ShareCreate, ShareOut
from app.services import folders, shares

router = APIRouter(dependencies=[Depends(require_admin)])


@router.post("/folders/{folder_id}/shares")
async def create_share(folder_id: str, body: ShareCreate) -> ShareOut:
    folder = await folders.get(object_id(folder_id))
    if not folder:
        raise HTTPException(404)
    return shares.to_out(await shares.create(folder["_id"], body.expires_at))


@router.get("/folders/{folder_id}/shares")
async def list_shares(folder_id: str) -> list[ShareOut]:
    valid = await shares.list_valid(object_id(folder_id))
    return [shares.to_out(share) for share in valid]


@router.delete("/shares/{share_id}", status_code=204)
async def revoke_share(share_id: str):
    if not await shares.revoke(object_id(share_id)):
        raise HTTPException(404)
