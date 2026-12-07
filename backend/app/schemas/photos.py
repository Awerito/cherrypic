from pydantic import BaseModel, Field


class PhotoCreate(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    content_type: str = Field(pattern=r"^image/")


class PhotoSelection(BaseModel):
    photo_ids: list[str] = Field(min_length=1)


class PhotosDeleted(BaseModel):
    # true when the deletion left the folder without photos, which deletes it
    folder_deleted: bool


class PhotoUpload(BaseModel):
    id: str
    # presigned URL the browser sends the file to with a PUT
    upload_url: str


class PhotoOut(BaseModel):
    id: str
    filename: str
    # size of the original as it is meant to be viewed
    width: int
    height: int
    # short-lived presigned URLs
    thumb_url: str
    preview_url: str
