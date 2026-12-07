from fastapi import APIRouter, Depends, HTTPException

from app.core.security import require_admin
from app.schemas.announcements import Announcement
from app.services import announcements

router = APIRouter(prefix="/announcement", dependencies=[Depends(require_admin)])


@router.get("")
async def get_announcement() -> Announcement | None:
    """Return the event announced on the home page, null when there is none."""
    announcement = await announcements.get()
    return announcement and announcements.to_out(announcement)


@router.put("")
async def announce(body: Announcement) -> Announcement:
    """Announce an event, in place of the one announced before, if any."""
    return announcements.to_out(await announcements.announce(body))


@router.delete("", status_code=204)
async def remove_announcement():
    if not await announcements.remove():
        raise HTTPException(404)
