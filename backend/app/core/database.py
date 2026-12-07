from pymongo import AsyncMongoClient

from app.core import config

# tz_aware: datetimes read back from Mongo carry their UTC offset
db = AsyncMongoClient(config.MONGO_URL, tz_aware=True)[config.MONGO_DB]


async def ensure_indexes():
    await db.shares.create_index("token", unique=True)
    # TTL index: Mongo deletes each share once its expires_at has passed
    await db.shares.create_index("expires_at", expireAfterSeconds=0)
