import asyncio

from fastapi import APIRouter, Depends, HTTPException

from app.core.security import require_admin
from app.routers.ids import object_id
from app.schemas.folders import (
    FolderCreate,
    FolderDetail,
    FolderHome,
    FolderOut,
    FolderRename,
)
from app.services import folders, photos

router = APIRouter(dependencies=[Depends(require_admin)])


@router.post("/folders")
async def create_folder(body: FolderCreate) -> FolderOut:
    return await folders.to_out(await folders.create(body.name))


@router.get("/folders")
async def list_folders() -> list[FolderOut]:
    every = await folders.list_all()
    return await asyncio.gather(*(folders.to_out(folder) for folder in every))


@router.delete("/folders/{folder_id}", status_code=204)
async def delete_folder(folder_id: str):
    """Delete the folder, its photos and its share links."""
    if not await folders.delete(object_id(folder_id)):
        raise HTTPException(404)


@router.put("/folders/{folder_id}/name")
async def rename_folder(folder_id: str, body: FolderRename) -> FolderOut:
    try:
        folder = await folders.rename(object_id(folder_id), body.name)
    except folders.NameTaken:
        raise HTTPException(409, "name taken")
    if not folder:
        raise HTTPException(404)
    return await folders.to_out(folder)


@router.put("/folders/{folder_id}/home")
async def set_folder_home(folder_id: str, body: FolderHome) -> FolderOut:
    """Show the folder on the public home page, or stop showing it."""
    folder = await folders.set_home(object_id(folder_id), body.on_home)
    if not folder:
        raise HTTPException(404)
    return await folders.to_out(folder)


@router.get("/folders/{folder_id}")
async def get_folder(folder_id: str) -> FolderDetail:
    folder = await folders.get(object_id(folder_id))
    if not folder:
        raise HTTPException(404)
    summary = await folders.to_out(folder)
    ready = await photos.list_ready(folder["_id"])
    return FolderDetail(
        **summary.model_dump(),
        photos=[photos.to_out(photo) for photo in ready],
    )
