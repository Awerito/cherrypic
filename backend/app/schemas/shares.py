from datetime import date, datetime, timezone
from typing import Annotated, Self

from pydantic import (
    AwareDatetime,
    BaseModel,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.core import clock
from app.schemas.photos import GalleryPhoto
from app.schemas.prices import Prices

# trimmed, and free to stay empty
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]


class ShareIn(BaseModel):
    """What the admin sets on a link, when creating it and when changing it."""

    # None: the link never expires
    expires_at: AwareDatetime | None = None
    # the photos the link shows. None: every photo the folder holds right now
    photo_ids: list[str] | None = Field(default=None, min_length=1)
    # the photos that stand for the link, among the ones it shows
    cover_ids: list[str] = []
    # true: the link shows watermarked photos and lets nothing be downloaded
    monetized: bool = False
    # empty: the link goes by the name of its folder
    title: ShortText = ""
    # the day of the event the photos are from
    event_date: date | None = None
    # where that event took place
    place: ShortText = ""
    # true: anyone finds the link on the home page
    on_home: bool = False
    # true: the link is the one on top of the home page
    on_top: bool = False
    # true: the link shows the photos of the announced event, which takes the
    # announcement down. Not kept with the link
    ends_announcement: bool = False

    @field_validator("expires_at")
    @classmethod
    def must_be_in_the_future(cls, value: datetime | None) -> datetime | None:
        if not value:
            return None
        if value <= datetime.now(timezone.utc):
            raise ValueError("must be in the future")
        # as precise as it gets stored, so the answer equals what is read later
        return clock.to_stored(value)

    @model_validator(mode="after")
    def only_a_link_on_the_home_page_is_on_top_of_it(self) -> Self:
        if self.on_top and not self.on_home:
            raise ValueError("a link on top of the home page is on the home page")
        return self


class ShareOut(BaseModel):
    id: str
    token: str
    expires_at: datetime | None
    # the photos the link shows, ordered by filename
    photo_ids: list[str]
    # how many those are
    photo_count: int
    # the photos that stand for the link, among the ones it shows
    cover_ids: list[str]
    monetized: bool
    title: str
    event_date: date | None
    place: str
    on_home: bool
    on_top: bool
    created_at: datetime


class GalleryOut(BaseModel):
    """What a visitor holding a share link sees."""

    name: str
    expires_at: datetime | None
    event_date: date | None
    place: str
    # true: the photos are watermarked and cannot be downloaded
    monetized: bool
    photos: list[GalleryPhoto]
    # the photos that stand for the link: its cover, or its first photos
    # without one
    cover_ids: list[str]
    # on a monetized link with samples, the watermarked thumbnail of its
    # first sample: what a preview looks like, beside the sample itself
    marked_sample_url: str | None
    # on a monetized link, what its photos cost: the cart counts with them
    prices: Prices | None
