import asyncio

from fastapi import APIRouter, Depends, HTTPException

from app.core.security import require_admin
from app.routers.ids import FolderAsked, object_id
from app.schemas.folders import FolderCreate, FolderDetail, FolderOut, FolderRename
from app.services import folders, photos

router = APIRouter(dependencies=[Depends(require_admin)])


@router.post("/folders")
async def create_folder(body: FolderCreate) -> FolderOut:
    return await folders.to_out(await folders.create(body.name))


@router.get("/folders")
async def list_folders() -> list[FolderOut]:
    """List the folders, once what interrupted uploads left is cleared.

    Only the admin ever sees those leftovers, and here is where they would.
    """
    await folders.sweep_abandoned()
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


@router.get("/folders/{folder_id}")
async def get_folder(folder: FolderAsked) -> FolderDetail:
    summary = await folders.to_out(folder)
    ready = await photos.list_ready(folder["_id"])
    return FolderDetail(
        **summary.model_dump(),
        photos=[photos.to_out(photo) for photo in ready],
    )
