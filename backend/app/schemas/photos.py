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


class Tint(BaseModel):
    """The colours of a photo, apart from the photo: a few cells of tint."""

    # how many cells across and down
    width: int
    height: int
    # three bytes per cell, red green and blue, row by row, in base64
    data: str


class GalleryPhoto(PhotoOut):
    """A photo as a visitor gets it."""

    # true: the two URLs lead to the photo as it is, and it can be downloaded.
    # False only on a monetized link, for the photos that are not on its cover
    free: bool
    # when not free, the two URLs lead to black and white, watermarked
    # versions, and this carries the colours. None for a free photo
    tint: Tint | None
