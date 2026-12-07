from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, Depends, Form, HTTPException, Response
from fastapi.responses import RedirectResponse, StreamingResponse

from app.routers.ids import object_id
from app.schemas.shares import GalleryOut
from app.services import folders, photos, shares, storage, zipper

# reachable by anyone holding a share token
router = APIRouter(prefix="/s")

# seconds a browser may reuse a gallery listing, so a reload finds the same
# image URLs and serves the images from its cache
GALLERY_CACHE = 600
# seconds a single-photo download URL stays valid: used right away by a redirect
DOWNLOAD_URL_TTL = 60


async def valid_share(token: str) -> dict:
    """Find the share behind a token, answering 404 once it is gone or expired."""
    share = await shares.get_valid(token)
    if not share:
        raise HTTPException(404)
    return share


ValidShare = Annotated[dict, Depends(valid_share)]


@router.get("/{token}")
async def get_gallery(share: ValidShare, response: Response) -> GalleryOut:
    """Return the folder behind a valid share link."""
    folder = await folders.get(share["folder_id"])
    lifetime = shares.lifetime(share)
    ready = await photos.list_ready(folder["_id"])
    response.headers["Cache-Control"] = (
        f"private, max-age={min(GALLERY_CACHE, lifetime)}"
    )
    return GalleryOut(
        name=folder["name"],
        expires_at=share["expires_at"],
        photos=[photos.to_out(photo, lifetime) for photo in ready],
    )


@router.get("/{token}/photos/{photo_id}/download")
async def download_photo(share: ValidShare, photo_id: str) -> RedirectResponse:
    """Send the browser to a one-minute URL that downloads the original."""
    found = await photos.find_ready(share["folder_id"], [object_id(photo_id)])
    if not found:
        raise HTTPException(404)
    photo = found[0]
    url = storage.download_url(
        storage.original_key(photo["_id"]), photo["filename"], DOWNLOAD_URL_TTL
    )
    return RedirectResponse(url)


@router.post("/{token}/zip")
async def download_zip(
    share: ValidShare, ids: Annotated[list[str], Form()]
) -> StreamingResponse:
    """Stream a ZIP with the originals of the chosen photos."""
    chosen = [object_id(photo_id) for photo_id in ids]
    # find_ready keeps a share from reaching photos of other folders
    found = await photos.find_ready(share["folder_id"], chosen)
    if not found:
        raise HTTPException(404)
    folder = await folders.get(share["folder_id"])
    filename = quote(f"{folder['name']}.zip")
    return StreamingResponse(
        zipper.zip_photos(found),
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{filename}"},
    )
