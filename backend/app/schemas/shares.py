from datetime import datetime, timezone

from pydantic import AwareDatetime, BaseModel, Field, field_validator

from app.schemas.photos import PhotoOut


class ShareCreate(BaseModel):
    # None: the link never expires
    expires_at: AwareDatetime | None = None
    # None: the link shows the whole folder, including photos added later
    photo_ids: list[str] | None = Field(default=None, min_length=1)

    @field_validator("expires_at")
    @classmethod
    def must_be_in_the_future(cls, value: datetime | None) -> datetime | None:
        if value and value <= datetime.now(timezone.utc):
            raise ValueError("must be in the future")
        return value


class ShareOut(BaseModel):
    id: str
    token: str
    expires_at: datetime | None
    # the photos the link is limited to, None when it shows the whole folder
    photo_ids: list[str] | None
    # how many those are
    photo_count: int | None
    created_at: datetime


class GalleryOut(BaseModel):
    """What a visitor holding a share link sees."""

    name: str
    expires_at: datetime | None
    photos: list[PhotoOut]
