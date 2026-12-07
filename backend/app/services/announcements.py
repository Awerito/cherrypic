from app.core import versions
from app.core.database import db
from app.schemas.announcements import Announcement

# there is one announcement at most: it is always stored under this id
ID = "coming"


def to_out(announcement: dict) -> Announcement:
    return Announcement(
        name=announcement["name"],
        event_date=announcement["event_date"],
        place=announcement["place"],
    )


async def get() -> dict | None:
    """Return the announcement, None when no event is announced."""
    return await db.announcements.find_one({"_id": ID})


async def announce(body: Announcement) -> dict:
    """Announce an event, in place of the one announced before, if any."""
    announcement = {
        "_id": ID,
        "schema_version": versions.ANNOUNCEMENTS,
        "name": body.name,
        # as text, YYYY-MM-DD: the database has no type for a day without a time
        "event_date": body.event_date and body.event_date.isoformat(),
        "place": body.place,
    }
    await db.announcements.replace_one({"_id": ID}, announcement, upsert=True)
    return announcement


async def remove() -> bool:
    """Take the announcement down. Returns False when there was none."""
    result = await db.announcements.delete_one({"_id": ID})
    return result.deleted_count > 0
