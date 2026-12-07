from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.photos import PhotoOut
from app.schemas.shares import ShareOut


class FolderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)


class FolderRename(BaseModel):
    # trimmed first, so a name made only of spaces counts as empty
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
    ]


class FolderHome(BaseModel):
    on_home: bool


class CoverPhoto(BaseModel):
    """One of the few photos that represent a folder in the folder list."""

    id: str
    width: int
    height: int
    # short-lived presigned URL
    thumb_url: str


class FolderOut(BaseModel):
    id: str
    name: str
    # the folder anyone sees, without a link, on the public home page
    on_home: bool
    created_at: datetime
    # how many processed photos the folder holds
    photo_count: int
    # its first photos by filename
    cover: list[CoverPhoto]
    # its share links that are still valid, newest first
    shares: list[ShareOut]


class FolderDetail(FolderOut):
    photos: list[PhotoOut]
