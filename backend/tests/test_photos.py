import io

import pytest

from app.services import storage
from tests.conftest import jpeg, register_photo, send_file, stored_image
from tests.reset import FILES_PER_PHOTO, stored_keys

# an id with the right shape that belongs to nothing
MISSING = "0123456789abcdef01234567"


async def filenames_in(admin, folder_id: str) -> list[str]:
    detail = (await admin.get(f"/folders/{folder_id}")).json()
    return [photo["filename"] for photo in detail["photos"]]


@pytest.mark.parametrize(
    "path",
    [
        f"/folders/{MISSING}/photos",
        f"/folders/{MISSING}/photos/delete",
        f"/photos/{MISSING}/complete",
    ],
)
async def test_photos_are_for_the_admin_only(visitor, path):
    assert (await visitor.post(path)).status_code == 401


async def test_registering_a_photo_hands_out_where_to_send_its_file(
    admin, create_folder
):
    folder = await create_folder("Summer")

    registered = await admin.post(
        f"/folders/{folder['id']}/photos",
        json={"filename": "a.jpg", "content_type": "image/jpeg"},
    )

    assert registered.status_code == 200
    upload = registered.json()
    # an address of the storage that names the original of this very photo
    assert upload["upload_url"].startswith("http://localhost:3900/")
    assert storage.original_key(upload["id"]) in upload["upload_url"]


async def test_a_registered_photo_is_not_shown_until_its_file_is_processed(
    admin, create_folder
):
    folder = await create_folder("Summer")

    await register_photo(admin, folder["id"], "a.jpg")

    assert await filenames_in(admin, folder["id"]) == []


async def test_a_photo_cannot_be_registered_in_a_folder_that_does_not_exist(admin):
    registered = await admin.post(
        f"/folders/{MISSING}/photos",
        json={"filename": "a.jpg", "content_type": "image/jpeg"},
    )

    assert registered.status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        {"filename": "a.pdf", "content_type": "application/pdf"},
        {"filename": "", "content_type": "image/jpeg"},
        {"filename": "x" * 256, "content_type": "image/jpeg"},
    ],
)
async def test_only_named_images_can_be_registered(admin, create_folder, body):
    folder = await create_folder("Summer")

    registered = await admin.post(f"/folders/{folder['id']}/photos", json=body)

    assert registered.status_code == 422


async def test_processing_a_photo_stores_a_thumbnail_and_a_preview(
    admin, create_folder, store_photo
):
    folder = await create_folder("Summer")

    photo = await store_photo(folder["id"], "wide.jpg", jpeg(2000, 1000))

    assert (photo["width"], photo["height"]) == (2000, 1000)
    # each fits its size on the longest side, in the proportions of the photo
    assert stored_image(storage.thumb_key(photo["id"])).size == (480, 240)
    assert stored_image(storage.preview_key(photo["id"])).size == (1600, 800)
    assert stored_image(storage.thumb_key(photo["id"])).format == "WEBP"
    assert storage.thumb_key(photo["id"]) in photo["thumb_url"]
    assert storage.preview_key(photo["id"]) in photo["preview_url"]
    assert await filenames_in(admin, folder["id"]) == ["wide.jpg"]


async def test_a_small_photo_is_not_enlarged(create_folder, store_photo):
    folder = await create_folder("Summer")

    photo = await store_photo(folder["id"], "small.jpg", jpeg(64, 48))

    assert stored_image(storage.thumb_key(photo["id"])).size == (64, 48)
    assert stored_image(storage.preview_key(photo["id"])).size == (64, 48)


async def test_a_photo_shot_sideways_is_stored_upright(create_folder, store_photo):
    folder = await create_folder("Summer")
    # orientation 6: the camera was held upright, the picture is saved lying down
    sideways = jpeg(64, 48, orientation=6)

    photo = await store_photo(folder["id"], "portrait.jpg", sideways)

    assert (photo["width"], photo["height"]) == (48, 64)
    assert stored_image(storage.thumb_key(photo["id"])).size == (48, 64)


async def test_processing_fails_while_the_file_has_not_arrived(admin, create_folder):
    folder = await create_folder("Summer")
    photo_id = await register_photo(admin, folder["id"])

    completed = await admin.post(f"/photos/{photo_id}/complete")

    assert completed.status_code == 409
    # the photo is still waiting: its file can arrive and be processed later
    send_file(photo_id, jpeg())
    assert (await admin.post(f"/photos/{photo_id}/complete")).status_code == 200


async def test_a_file_that_is_not_an_image_is_discarded(admin, create_folder):
    folder = await create_folder("Summer")
    photo_id = await register_photo(admin, folder["id"])
    send_file(photo_id, io.BytesIO(b"not an image at all"))

    completed = await admin.post(f"/photos/{photo_id}/complete")

    assert completed.status_code == 422
    assert stored_keys() == []
    assert (await admin.post(f"/photos/{photo_id}/complete")).status_code == 404


async def test_a_photo_that_does_not_exist_cannot_be_processed(admin):
    assert (await admin.post(f"/photos/{MISSING}/complete")).status_code == 404


async def test_deleting_photos_removes_them_and_their_files(
    admin, create_folder, store_photo
):
    folder = await create_folder("Summer")
    a = await store_photo(folder["id"], "a.jpg")
    b = await store_photo(folder["id"], "b.jpg")
    await store_photo(folder["id"], "c.jpg")

    deleted = await admin.post(
        f"/folders/{folder['id']}/photos/delete", json={"photo_ids": [a["id"], b["id"]]}
    )

    assert deleted.json() == {"folder_deleted": False}
    assert await filenames_in(admin, folder["id"]) == ["c.jpg"]
    # only the files of the one photo left
    assert len(stored_keys()) == FILES_PER_PHOTO


async def test_deleting_the_last_photo_deletes_the_folder(
    admin, create_folder, store_photo
):
    folder = await create_folder("Summer")
    photo = await store_photo(folder["id"])

    deleted = await admin.post(
        f"/folders/{folder['id']}/photos/delete", json={"photo_ids": [photo["id"]]}
    )

    assert deleted.json() == {"folder_deleted": True}
    assert (await admin.get(f"/folders/{folder['id']}")).status_code == 404
    assert stored_keys() == []


async def test_photos_of_another_folder_are_not_deleted(
    admin, create_folder, store_photo
):
    summer = await create_folder("Summer")
    winter = await create_folder("Winter")
    await store_photo(summer["id"], "summer.jpg")
    other = await store_photo(winter["id"], "winter.jpg")

    deleted = await admin.post(
        f"/folders/{summer['id']}/photos/delete", json={"photo_ids": [other["id"]]}
    )

    assert deleted.json() == {"folder_deleted": False}
    assert await filenames_in(admin, winter["id"]) == ["winter.jpg"]
    assert await filenames_in(admin, summer["id"]) == ["summer.jpg"]


async def test_deleting_photos_needs_a_folder_and_at_least_one_photo(
    admin, create_folder
):
    folder = await create_folder("Summer")

    in_missing_folder = await admin.post(
        f"/folders/{MISSING}/photos/delete", json={"photo_ids": [MISSING]}
    )
    none_chosen = await admin.post(
        f"/folders/{folder['id']}/photos/delete", json={"photo_ids": []}
    )

    assert in_missing_folder.status_code == 404
    assert none_chosen.status_code == 422
