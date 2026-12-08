from typing import Annotated

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import Depends, HTTPException

from app.services import folders


def object_id(value: str) -> ObjectId:
    """Parse an id taken from a request, answering 404 when it is malformed."""
    try:
        return ObjectId(value)
    except InvalidId:
        raise HTTPException(404)


async def folder_asked(folder_id: str) -> dict:
    """Load the folder a request names, answering 404 when there is none."""
    folder = await folders.get(object_id(folder_id))
    if not folder:
        raise HTTPException(404)
    return folder


# the folder named in the path of a request
FolderAsked = Annotated[dict, Depends(folder_asked)]
