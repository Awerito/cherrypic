from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.photos import PhotoOut


class FolderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)


class FolderOut(BaseModel):
    id: str
    name: str
    created_at: datetime


class FolderDetail(FolderOut):
    photos: list[PhotoOut]
