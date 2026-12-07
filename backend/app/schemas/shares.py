from datetime import datetime, timezone

from pydantic import AwareDatetime, BaseModel, Field, field_validator

from app.core import clock
from app.schemas.photos import GalleryPhoto


class ShareCreate(BaseModel):
    # None: the link never expires
    expires_at: AwareDatetime | None = None
    # None: the link shows the whole folder, including photos added later
    photo_ids: list[str] | None = Field(default=None, min_length=1)
    # true: the link shows watermarked photos and lets nothing be downloaded
    monetized: bool = False

    @field_validator("expires_at")
    @classmethod
    def must_be_in_the_future(cls, value: datetime | None) -> datetime | None:
        if not value:
            return None
        if value <= datetime.now(timezone.utc):
            raise ValueError("must be in the future")
        # as precise as it gets stored, so the answer equals what is read later
        return clock.to_stored(value)


class ShareMonetization(BaseModel):
    monetized: bool


class ShareOut(BaseModel):
    id: str
    token: str
    expires_at: datetime | None
    # the photos the link is limited to, None when it shows the whole folder
    photo_ids: list[str] | None
    # how many those are
    photo_count: int | None
    monetized: bool
    created_at: datetime


class GalleryOut(BaseModel):
    """What a visitor holding a share link sees."""

    name: str
    expires_at: datetime | None
    # true: the photos are watermarked and cannot be downloaded
    monetized: bool
    photos: list[GalleryPhoto]
