from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.photos import PhotoOut


class FolderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)


class FolderHome(BaseModel):
    on_home: bool


class FolderOut(BaseModel):
    id: str
    name: str
    # the folder anyone sees, without a link, on the public home page
    on_home: bool
    created_at: datetime


class FolderDetail(FolderOut):
    photos: list[PhotoOut]
