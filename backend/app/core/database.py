from pymongo import AsyncMongoClient

from app.core import config

# tz_aware: datetimes read back from Mongo carry their UTC offset
db = AsyncMongoClient(config.MONGO_URL, tz_aware=True)[config.MONGO_DB]


async def ensure_indexes():
    await db.shares.create_index("token", unique=True)
    # TTL index: Mongo deletes each share once its expires_at has passed
    await db.shares.create_index("expires_at", expireAfterSeconds=0)
    await db.orders.create_index("token", unique=True)
    # one order per purchase, however many times the browser asks for it
    await db.orders.create_index("key", unique=True)
    # Flow's confirmation names an order by the token of its payment
    await db.orders.create_index("flow_token", unique=True)
