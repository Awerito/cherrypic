from dataclasses import dataclass
from datetime import date, datetime
from typing import Annotated
from urllib.parse import quote

from bson import ObjectId
from fastapi import APIRouter, Depends, Form, HTTPException, Response
from fastapi.responses import RedirectResponse, StreamingResponse

from app.routers.ids import object_id
from app.schemas.shares import GalleryOut
from app.services import folders, photos, shares, storage, zipper

# seconds a single-photo download URL stays valid: used right away by a redirect
DOWNLOAD_URL_TTL = 60


@dataclass
class Access:
    """A visitor's permission to see what one share link shows."""

    folder_id: ObjectId
    # when the permission ends, None when it does not
    expires_at: datetime | None
    # seconds that image URLs handed to the visitor may stay valid
    url_ttl: int
    # the photos the visitor may see
    photo_ids: list[ObjectId]
    # true: the visitor sees watermarked photos and cannot download them
    monetized: bool
    # what the visitor reads as the name of what they see, empty for the name
    # of the folder
    title: str
    # the photos the visitor gets as they are
    free_ids: list[ObjectId]
    event_date: date | None
    place: str
    # the photos that stand for the link
    cover_ids: list[ObjectId]

    def gives_free(self, photo: dict) -> bool:
        """Tell whether the visitor gets a photo as it is, and may download it."""
        return photo["_id"] in self.free_ids

    async def visible(self, wanted: list[ObjectId] | None = None) -> list[dict]:
        """List the photos the visitor may see, ordered by filename.

        When wanted is given, only those among them.
        """
        allowed = self.photo_ids
        if wanted is not None:
            allowed = [photo_id for photo_id in wanted if photo_id in allowed]
        return await photos.find_ready(self.folder_id, allowed)


async def share_access(token: str) -> Access:
    """Grant what a share link shows, 404 once it is gone or expired."""
    share = await shares.get_valid(token)
    if not share:
        raise HTTPException(404)
    return Access(
        share["folder_id"],
        share["expires_at"],
        shares.lifetime(share),
        share["photo_ids"],
        share["monetized"],
        share["title"],
        shares.free_ids(share),
        share["event_date"],
        share["place"],
        shares.shown_cover_ids(share),
    )


# reachable by anyone holding a share token
router = APIRouter(prefix="/s/{token}")
Granted = Annotated[Access, Depends(share_access)]


@router.get("")
async def get_gallery(access: Granted, response: Response) -> GalleryOut:
    """Return the photos the visitor was granted."""
    folder = await folders.get(access.folder_id)
    ready = await access.visible()
    samples = [photo for photo in ready if access.gives_free(photo)]
    marked_sample_url = (
        storage.read_url(storage.protected_thumb_key(samples[0]["_id"]), access.url_ttl)
        if access.monetized and samples
        else None
    )
    # never reused by the browser: a reload must stop showing at once a link
    # that was changed, revoked or has expired
    response.headers["Cache-Control"] = "no-store"
    return GalleryOut(
        name=access.title or folder["name"],
        expires_at=access.expires_at,
        event_date=access.event_date,
        place=access.place,
        monetized=access.monetized,
        photos=[
            photos.to_visitor(photo, access.url_ttl, access.gives_free(photo))
            for photo in ready
        ],
        cover_ids=[str(photo_id) for photo_id in access.cover_ids],
        marked_sample_url=marked_sample_url,
    )


@router.get("/photos/{photo_id}/download")
async def download_photo(access: Granted, photo_id: str) -> RedirectResponse:
    """Send the browser to a one-minute URL that downloads the original.

    403 for a photo the visitor sees but does not get for free.
    """
    found = await access.visible([object_id(photo_id)])
    if not found:
        raise HTTPException(404)
    photo = found[0]
    if not access.gives_free(photo):
        raise HTTPException(403)
    url = storage.download_url(
        storage.original_key(photo["_id"]), photo["filename"], DOWNLOAD_URL_TTL
    )
    return RedirectResponse(url)


@router.post("/zip")
async def download_zip(
    access: Granted, ids: Annotated[list[str], Form()]
) -> StreamingResponse:
    """Stream a ZIP with the originals of the chosen photos.

    Photos the visitor does not get for free are left out, and 403 answers
    when that leaves none.
    """
    # access.visible drops any id the visitor was not granted
    found = await access.visible([object_id(photo_id) for photo_id in ids])
    if not found:
        raise HTTPException(404)
    free = [photo for photo in found if access.gives_free(photo)]
    if not free:
        raise HTTPException(403)
    folder = await folders.get(access.folder_id)
    filename = quote(f"{folder['name']}.zip")
    return StreamingResponse(
        zipper.zip_photos(free),
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{filename}"},
    )
