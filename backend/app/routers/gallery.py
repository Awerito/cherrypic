from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated
from urllib.parse import quote

from bson import ObjectId
from fastapi import APIRouter, Depends, Form, HTTPException, Response
from fastapi.responses import RedirectResponse, StreamingResponse

from app.routers.ids import object_id
from app.schemas.shares import GalleryOut
from app.services import folders, photos, shares, storage, zipper

# seconds a browser may reuse a gallery listing, so a reload finds the same
# image URLs and serves the images from its cache
GALLERY_CACHE = 600
# seconds a single-photo download URL stays valid: used right away by a redirect
DOWNLOAD_URL_TTL = 60


@dataclass
class Access:
    """A visitor's permission to see one folder."""

    folder_id: ObjectId
    # when the permission ends, None when it does not
    expires_at: datetime | None
    # seconds that image URLs handed to the visitor may stay valid
    url_ttl: int


async def share_access(token: str) -> Access:
    """Grant the folder behind a share link, 404 once it is gone or expired."""
    share = await shares.get_valid(token)
    if not share:
        raise HTTPException(404)
    return Access(share["folder_id"], share["expires_at"], shares.lifetime(share))


async def home_access() -> Access:
    """Grant the folder shown on the home page, 404 when there is none."""
    folder = await folders.get_home()
    if not folder:
        raise HTTPException(404)
    return Access(folder["_id"], None, storage.URL_TTL)


def gallery_router(prefix: str, grant: Callable) -> APIRouter:
    """Build the public gallery endpoints for one way of granting access."""
    router = APIRouter(prefix=prefix)
    Granted = Annotated[Access, Depends(grant)]

    @router.get("")
    async def get_gallery(access: Granted, response: Response) -> GalleryOut:
        """Return the folder the visitor was granted."""
        folder = await folders.get(access.folder_id)
        ready = await photos.list_ready(access.folder_id)
        response.headers["Cache-Control"] = (
            f"private, max-age={min(GALLERY_CACHE, access.url_ttl)}"
        )
        return GalleryOut(
            name=folder["name"],
            expires_at=access.expires_at,
            photos=[photos.to_out(photo, access.url_ttl) for photo in ready],
        )

    @router.get("/photos/{photo_id}/download")
    async def download_photo(access: Granted, photo_id: str) -> RedirectResponse:
        """Send the browser to a one-minute URL that downloads the original."""
        found = await photos.find_ready(access.folder_id, [object_id(photo_id)])
        if not found:
            raise HTTPException(404)
        photo = found[0]
        url = storage.download_url(
            storage.original_key(photo["_id"]), photo["filename"], DOWNLOAD_URL_TTL
        )
        return RedirectResponse(url)

    @router.post("/zip")
    async def download_zip(
        access: Granted, ids: Annotated[list[str], Form()]
    ) -> StreamingResponse:
        """Stream a ZIP with the originals of the chosen photos."""
        chosen = [object_id(photo_id) for photo_id in ids]
        # find_ready keeps the visitor from reaching photos of other folders
        found = await photos.find_ready(access.folder_id, chosen)
        if not found:
            raise HTTPException(404)
        folder = await folders.get(access.folder_id)
        filename = quote(f"{folder['name']}.zip")
        return StreamingResponse(
            zipper.zip_photos(found),
            media_type="application/zip",
            headers={"Content-Disposition": f"attachment; filename*=UTF-8''{filename}"},
        )

    return router


# reachable by anyone holding a share token
share_router = gallery_router("/s/{token}", share_access)
# reachable by anyone
home_router = gallery_router("/home", home_access)
