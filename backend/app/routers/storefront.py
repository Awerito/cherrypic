from fastapi import APIRouter, Response

from app.schemas.storefront import Album, StorefrontOut
from app.services import announcements, folders, photos, shares

# reachable by anyone
router = APIRouter(prefix="/storefront")

# photos that stand for an album whose link has no cover
FIRST_PHOTOS = 4


async def _album(share: dict) -> Album:
    """Shape a link on the home page as the album anyone sees there."""
    folder = await folders.get(share["folder_id"])
    cover_ids = share["cover_ids"] or share["photo_ids"][:FIRST_PHOTOS]
    cover = await photos.find_ready(share["folder_id"], cover_ids)
    monetized = share["monetized"]
    # the cover of a monetized link is its free sample, and nothing else is
    free_ids = share["cover_ids"] if monetized else share["photo_ids"]
    return Album(
        token=share["token"],
        title=share["title"] or folder["name"],
        event_date=share["event_date"],
        place=share["place"],
        monetized=monetized,
        on_top=share["on_top"],
        photo_count=len(share["photo_ids"]),
        free_count=len(free_ids),
        cover=[
            photos.to_visitor(photo, shares.lifetime(share), photo["_id"] in free_ids)
            for photo in cover
        ],
    )


@router.get("")
async def get_storefront(response: Response) -> StorefrontOut:
    """Return what the public home page shows."""
    announcement = await announcements.get()
    # ponytail: two queries per album, turn into aggregations over all the
    # albums at once if the home page gets slow
    albums = [await _album(share) for share in await shares.list_on_home()]
    # never reused by the browser: a reload must stop showing at once an album
    # that was taken off the home page, revoked or has expired
    response.headers["Cache-Control"] = "no-store"
    return StorefrontOut(
        announcement=announcement and announcements.to_out(announcement),
        albums=albums,
    )
