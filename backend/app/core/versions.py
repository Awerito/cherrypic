# Schema version of each collection: what new documents are written with, and
# the only shape the application reads. Raising one needs the upgrade that
# takes the stored documents there, in app/services/upgrades.py
FOLDERS = 3
PHOTOS = 2
SHARES = 3
ANNOUNCEMENTS = 1
PRICES = 1
ORDERS = 1


def at(version: int) -> dict:
    """Build the Mongo filter matching documents stored at a schema version."""
    if version == 1:
        # documents from before versions were written carry none: matching
        # None also matches a missing field
        return {"schema_version": {"$in": [1, None]}}
    return {"schema_version": version}
