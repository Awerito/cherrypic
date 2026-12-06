from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from auth import require_admin
from db import db

router = APIRouter(prefix="/api", dependencies=[Depends(require_admin)])


def folder_out(folder: dict) -> dict:
    """Shape a folder document for the API."""
    return {
        "id": str(folder["_id"]),
        "name": folder["name"],
        "created_at": folder["created_at"],
    }


class NewFolder(BaseModel):
    name: str = Field(min_length=1, max_length=200)


@router.post("/folders")
async def create_folder(body: NewFolder):
    folder = {"name": body.name, "created_at": datetime.now(timezone.utc)}
    await db.folders.insert_one(folder)
    return folder_out(folder)


@router.get("/folders")
async def list_folders():
    """List every folder, newest first."""
    folders = db.folders.find().sort("created_at", -1)
    return [folder_out(folder) async for folder in folders]
