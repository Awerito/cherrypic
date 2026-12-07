from fastapi import APIRouter, Depends, HTTPException

from app.core.security import require_admin
from app.routers.ids import object_id
from app.schemas.photos import (
    PhotoCreate,
    PhotoOut,
    PhotosDeleted,
    PhotoSelection,
    PhotoUpload,
)
from app.services import folders, photos

router = APIRouter(dependencies=[Depends(require_admin)])


@router.post("/folders/{folder_id}/photos")
async def create_photo(folder_id: str, body: PhotoCreate) -> PhotoUpload:
    """Register a photo and return the URL the browser uploads its file to."""
    folder = await folders.get(object_id(folder_id))
    if not folder:
        raise HTTPException(404)
    return await photos.register(folder["_id"], body.filename, body.content_type)


@router.post("/folders/{folder_id}/photos/delete")
async def delete_photos(folder_id: str, body: PhotoSelection) -> PhotosDeleted:
    """Delete the chosen photos of a folder, and the folder if none is left."""
    folder = await folders.get(object_id(folder_id))
    if not folder:
        raise HTTPException(404)
    chosen = [object_id(photo_id) for photo_id in body.photo_ids]
    await photos.delete_selected(folder["_id"], chosen)
    return PhotosDeleted(folder_deleted=await folders.delete_if_empty(folder["_id"]))


@router.post("/photos/{photo_id}/complete")
async def complete_photo(photo_id: str) -> PhotoOut:
    """Process a photo once the browser has finished uploading its file."""
    photo = await photos.get(object_id(photo_id))
    if not photo:
        raise HTTPException(404)
    try:
        return photos.to_out(await photos.complete(photo))
    except photos.UploadMissing:
        raise HTTPException(409, "file not uploaded")
    except photos.NotAnImage:
        raise HTTPException(422, "not an image")
