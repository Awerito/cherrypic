from bson import ObjectId
from bson.errors import InvalidId
from fastapi import HTTPException


def object_id(value: str) -> ObjectId:
    """Parse an id taken from a request, answering 404 when it is malformed."""
    try:
        return ObjectId(value)
    except InvalidId:
        raise HTTPException(404)
