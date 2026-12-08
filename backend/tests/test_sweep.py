from datetime import datetime, timedelta, timezone

from bson import ObjectId

from app.core.database import db
from tests.conftest import jpeg, register_photo, send_file
from tests.reset import FILES_PER_PHOTO, stored_keys

# older than the two hours after which an unfinished upload is given up on
LONG_AGO = datetime.now(timezone.utc) - timedelta(hours=3)


async def age(collection: str, document_id: str):
    """Move the creation of a document three hours into the past."""
    await db[collection].update_one(
        {"_id": ObjectId(document_id)}, {"$set": {"created_at": LONG_AGO}}
    )


async def list_folders(admin):
    """Open the list of folders, as the admin does: it clears what is left over."""
    assert (await admin.get("/folders")).status_code == 200


async def folder_exists(admin, folder_id: str) -> bool:
    return (await admin.get(f"/folders/{folder_id}")).status_code == 200


async def test_an_upload_that_never_finished_is_cleared_with_its_file(
    admin, create_folder, store_photo
):
    folder = await create_folder("Summer")
    kept = await store_photo(folder["id"], "kept.jpg")
    abandoned = await register_photo(admin, folder["id"], "abandoned.jpg")
    # its file arrived, but the browser never asked to process it
    send_file(abandoned, jpeg())
    await age("photos", abandoned)

    await list_folders(admin)

    assert (await admin.post(f"/photos/{abandoned}/complete")).status_code == 404
    assert all(kept["id"] in key for key in stored_keys())
    assert len(stored_keys()) == FILES_PER_PHOTO


async def test_an_upload_still_on_its_way_is_left_alone(admin, create_folder):
    folder = await create_folder("Summer")
    recent = await register_photo(admin, folder["id"])

    await list_folders(admin)

    send_file(recent, jpeg())
    assert (await admin.post(f"/photos/{recent}/complete")).status_code == 200


async def test_a_stored_photo_is_never_swept_however_old(
    admin, create_folder, store_photo
):
    folder = await create_folder("Summer")
    photo = await store_photo(folder["id"])
    await age("photos", photo["id"])
    await age("folders", folder["id"])

    await list_folders(admin)

    assert await folder_exists(admin, folder["id"])
    assert len(stored_keys()) == FILES_PER_PHOTO


async def test_an_old_folder_that_never_got_a_photo_is_cleared(admin, create_folder):
    folder = await create_folder("Summer")
    await age("folders", folder["id"])

    await list_folders(admin)

    assert not await folder_exists(admin, folder["id"])


async def test_a_folder_whose_only_upload_was_abandoned_is_cleared(
    admin, create_folder
):
    folder = await create_folder("Summer")
    abandoned = await register_photo(admin, folder["id"])
    await age("photos", abandoned)
    await age("folders", folder["id"])

    await list_folders(admin)

    assert not await folder_exists(admin, folder["id"])


async def test_a_folder_just_created_is_left_alone(admin, create_folder):
    folder = await create_folder("Summer")

    await list_folders(admin)

    assert await folder_exists(admin, folder["id"])
