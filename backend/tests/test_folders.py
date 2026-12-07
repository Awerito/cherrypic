import pytest

from tests.conftest import stored_keys

# an id with the right shape that belongs to no folder
MISSING = "0123456789abcdef01234567"


async def names_listed(admin) -> list[str]:
    return [folder["name"] for folder in (await admin.get("/folders")).json()]


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/folders"),
        ("POST", "/folders"),
        ("GET", f"/folders/{MISSING}"),
        ("DELETE", f"/folders/{MISSING}"),
        ("PUT", f"/folders/{MISSING}/name"),
        ("PUT", f"/folders/{MISSING}/home"),
    ],
)
async def test_folders_are_for_the_admin_only(visitor, method, path):
    response = await visitor.request(method, path)

    assert response.status_code == 401


async def test_a_new_folder_starts_empty_and_off_the_home_page(create_folder):
    folder = await create_folder("Summer")

    assert folder["name"] == "Summer"
    assert folder["on_home"] is False
    assert folder["photo_count"] == 0
    assert folder["cover"] == []
    assert folder["shares"] == []


async def test_creating_a_folder_answers_exactly_what_was_stored(admin, create_folder):
    created = await create_folder("Summer")

    detail = (await admin.get(f"/folders/{created['id']}")).json()

    assert detail == created | {"photos": []}


async def test_the_name_of_a_new_folder_is_trimmed(create_folder):
    folder = await create_folder("  Summer  ")

    assert folder["name"] == "Summer"


@pytest.mark.parametrize("name", ["", "   ", "x" * 201])
async def test_a_new_folder_needs_a_name_of_1_to_200_characters(admin, name):
    response = await admin.post("/folders", json={"name": name})

    assert response.status_code == 422


async def test_a_repeated_name_is_numbered_on_creation(create_folder):
    names = [(await create_folder("Summer"))["name"] for _ in range(3)]

    assert names == ["Summer", "Summer (2)", "Summer (3)"]


async def test_the_numbering_takes_the_first_free_number(admin, create_folder):
    await create_folder("Summer")
    second = await create_folder("Summer")
    await create_folder("Summer")
    await admin.delete(f"/folders/{second['id']}")

    again = await create_folder("Summer")

    assert again["name"] == "Summer (2)"


async def test_a_folder_is_listed_only_once_it_holds_a_stored_photo(
    admin, create_folder, store_photo
):
    folder = await create_folder("Summer")
    # registered, but its file never arrives
    await admin.post(
        f"/folders/{folder['id']}/photos",
        json={"filename": "late.jpg", "content_type": "image/jpeg"},
    )
    assert await names_listed(admin) == []

    await store_photo(folder["id"])

    assert await names_listed(admin) == ["Summer"]


async def test_folders_are_listed_newest_first(admin, create_folder, store_photo):
    for name in ("First", "Second", "Third"):
        await store_photo((await create_folder(name))["id"])

    assert await names_listed(admin) == ["Third", "Second", "First"]


async def test_a_listed_folder_counts_its_photos_and_shows_a_cover(
    admin, create_folder, store_photo
):
    folder = await create_folder("Summer")
    for number in range(8):
        await store_photo(folder["id"], f"{number}.jpg")

    [listed] = (await admin.get("/folders")).json()

    assert listed["photo_count"] == 8
    # the cover stops at six photos
    assert len(listed["cover"]) == 6


async def test_a_folder_shows_its_photos_ordered_by_filename(
    admin, create_folder, store_photo
):
    folder = await create_folder("Summer")
    for filename in ("b.jpg", "c.jpg", "a.jpg"):
        await store_photo(folder["id"], filename)

    detail = (await admin.get(f"/folders/{folder['id']}")).json()

    assert [photo["filename"] for photo in detail["photos"]] == [
        "a.jpg",
        "b.jpg",
        "c.jpg",
    ]


async def test_a_folder_that_does_not_exist_is_not_found(admin):
    assert (await admin.get(f"/folders/{MISSING}")).status_code == 404
    assert (await admin.delete(f"/folders/{MISSING}")).status_code == 404
    renamed = await admin.put(f"/folders/{MISSING}/name", json={"name": "Any"})
    assert renamed.status_code == 404
    on_home = await admin.put(f"/folders/{MISSING}/home", json={"on_home": True})
    assert on_home.status_code == 404


async def test_a_folder_can_be_renamed(admin, create_folder):
    folder = await create_folder("Summer")

    renamed = await admin.put(
        f"/folders/{folder['id']}/name", json={"name": "  Winter  "}
    )

    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Winter"
    detail = (await admin.get(f"/folders/{folder['id']}")).json()
    assert detail["name"] == "Winter"


async def test_renaming_to_the_name_of_another_folder_is_refused(admin, create_folder):
    await create_folder("Summer")
    winter = await create_folder("Winter")

    renamed = await admin.put(f"/folders/{winter['id']}/name", json={"name": "Summer"})

    assert renamed.status_code == 409
    detail = (await admin.get(f"/folders/{winter['id']}")).json()
    assert detail["name"] == "Winter"


async def test_renaming_a_folder_to_its_own_name_is_accepted(admin, create_folder):
    folder = await create_folder("Summer")

    renamed = await admin.put(f"/folders/{folder['id']}/name", json={"name": "Summer"})

    assert renamed.status_code == 200


@pytest.mark.parametrize("name", ["", "   ", "x" * 201])
async def test_a_rename_needs_a_name_of_1_to_200_characters(admin, create_folder, name):
    folder = await create_folder("Summer")

    renamed = await admin.put(f"/folders/{folder['id']}/name", json={"name": name})

    assert renamed.status_code == 422


async def test_only_one_folder_is_on_the_home_page(admin, create_folder):
    summer = await create_folder("Summer")
    winter = await create_folder("Winter")
    await admin.put(f"/folders/{summer['id']}/home", json={"on_home": True})

    await admin.put(f"/folders/{winter['id']}/home", json={"on_home": True})

    assert (await admin.get(f"/folders/{summer['id']}")).json()["on_home"] is False
    assert (await admin.get(f"/folders/{winter['id']}")).json()["on_home"] is True


async def test_a_folder_can_be_taken_off_the_home_page(admin, create_folder):
    folder = await create_folder("Summer")
    await admin.put(f"/folders/{folder['id']}/home", json={"on_home": True})

    await admin.put(f"/folders/{folder['id']}/home", json={"on_home": False})

    assert (await admin.get(f"/folders/{folder['id']}")).json()["on_home"] is False


async def test_deleting_a_folder_deletes_its_photos_files_and_links(
    admin, visitor, create_folder, store_photo
):
    folder = await create_folder("Summer")
    await store_photo(folder["id"], "a.jpg")
    await store_photo(folder["id"], "b.jpg")
    shared = await admin.post(
        f"/folders/{folder['id']}/shares", json={"expires_at": None, "photo_ids": None}
    )
    token = shared.json()["token"]
    assert (await visitor.get(f"/s/{token}")).status_code == 200
    # an original, a thumbnail and a preview per photo
    assert len(stored_keys()) == 6

    deleted = await admin.delete(f"/folders/{folder['id']}")

    assert deleted.status_code == 204
    assert (await admin.get(f"/folders/{folder['id']}")).status_code == 404
    assert (await visitor.get(f"/s/{token}")).status_code == 404
    assert stored_keys() == []


async def test_deleting_a_folder_leaves_the_others_alone(
    admin, create_folder, store_photo
):
    summer = await create_folder("Summer")
    winter = await create_folder("Winter")
    await store_photo(summer["id"])
    await store_photo(winter["id"])

    await admin.delete(f"/folders/{summer['id']}")

    assert await names_listed(admin) == ["Winter"]
    assert len(stored_keys()) == 3
