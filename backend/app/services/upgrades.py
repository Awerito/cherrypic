from app.core import versions
from app.core.database import db


async def folders_to_2():
    """Make every folder say outright whether it is on the home page."""
    old = versions.at(1)
    await db.folders.update_many(
        old | {"on_home": {"$exists": False}}, {"$set": {"on_home": False}}
    )
    await db.folders.update_many(old, {"$set": {"schema_version": 2}})


# the upgrade that takes a collection from a version to the next one. Each
# marks a document with its new version together with the change, so one that
# stops halfway carries on from where it was when it runs again
STEPS = {
    ("folders", 1): folders_to_2,
}

CURRENT = {
    "folders": versions.FOLDERS,
    "photos": versions.PHOTOS,
    "shares": versions.SHARES,
}


async def run():
    """Bring every stored document up to the current version of its collection."""
    for collection, current in CURRENT.items():
        for version in range(1, current):
            await STEPS[collection, version]()
