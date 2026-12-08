from app.core import config, database
from app.services import storage

COLLECTIONS = ("folders", "photos", "shares", "announcements", "prices", "orders")
# what the bucket holds of a stored photo: its original, the thumbnail and
# preview, and the protected thumbnail and preview
FILES_PER_PHOTO = 5


def stored_keys() -> list[str]:
    """List the key of every object in the bucket."""
    pages = storage.s3.get_paginator("list_objects_v2").paginate(
        Bucket=config.S3_BUCKET
    )
    return [item["Key"] for page in pages for item in page.get("Contents", [])]


async def reset_stores():
    """Leave an existing, empty bucket and an empty database.

    Destroys everything in both: callers check first that they are pointed at
    stores of their own.
    """
    existing = [bucket["Name"] for bucket in storage.s3.list_buckets()["Buckets"]]
    if config.S3_BUCKET not in existing:
        storage.s3.create_bucket(Bucket=config.S3_BUCKET)
    storage.delete_many(stored_keys())
    for collection in COLLECTIONS:
        await database.db[collection].delete_many({})
