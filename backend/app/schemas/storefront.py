from datetime import date

from pydantic import BaseModel

from app.schemas.announcements import Announcement
from app.schemas.photos import GalleryPhoto


class Album(BaseModel):
    """A link on the home page, as anyone sees it there."""

    # opens the album: /s/<token>
    token: str
    # the title of the link, or the name of its folder when it has none
    title: str
    event_date: date | None
    place: str
    # true: its photos are watermarked and cannot be downloaded, cover aside
    monetized: bool
    # true: it is the album on top of the home page
    on_top: bool
    photo_count: int
    # how many of its photos are free: all of them unless it is monetized
    free_count: int
    # the photos that stand for it: its cover, or its first photos without one
    cover: list[GalleryPhoto]


class StorefrontOut(BaseModel):
    """The public home page: what is coming, and the albums on show."""

    announcement: Announcement | None
    # the album on top first, then newest first
    albums: list[Album]
