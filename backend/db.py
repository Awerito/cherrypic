from bson import ObjectId
from bson.errors import InvalidId
from fastapi import HTTPException
from pymongo import AsyncMongoClient

import settings

# tz_aware: datetimes read back from Mongo carry their UTC offset
db = AsyncMongoClient(settings.MONGO_URL, tz_aware=True)["cherrypic"]


async def ensure_indexes():
    await db.shares.create_index("token", unique=True)
    # TTL index: Mongo deletes each share once its expires_at has passed
    await db.shares.create_index("expires_at", expireAfterSeconds=0)


def object_id(value: str) -> ObjectId:
    """Parse an id taken from a URL, answering 404 when it is malformed."""
    try:
        return ObjectId(value)
    except InvalidId:
        raise HTTPException(404)
