from fastapi import APIRouter, Depends, HTTPException

from app.core.security import require_admin
from app.routers.ids import object_id
from app.schemas.folders import FolderCreate, FolderDetail, FolderOut
from app.services import folders, photos

router = APIRouter(dependencies=[Depends(require_admin)])


@router.post("/folders")
async def create_folder(body: FolderCreate) -> FolderOut:
    return folders.to_out(await folders.create(body.name))


@router.get("/folders")
async def list_folders() -> list[FolderOut]:
    return [folders.to_out(folder) for folder in await folders.list_all()]


@router.get("/folders/{folder_id}")
async def get_folder(folder_id: str) -> FolderDetail:
    folder = await folders.get(object_id(folder_id))
    if not folder:
        raise HTTPException(404)
    ready = await photos.list_ready(folder["_id"])
    return FolderDetail(
        **folders.to_out(folder).model_dump(),
        photos=[photos.to_out(photo) for photo in ready],
    )
