import io
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlparse
from zipfile import ZipFile

from bson import ObjectId

from app.core.database import db
from app.services import storage
from tests.conftest import jpeg

# an id with the right shape that belongs to nothing
MISSING = "0123456789abcdef01234567"


def filenames(gallery: dict) -> list[str]:
    return [photo["filename"] for photo in gallery["photos"]]


async def zip_of(visitor, source: str, photo_ids: list[str]):
    """Ask for the ZIP of some photos, as the download form of the page does."""
    return await visitor.post(f"{source}/zip", data={"ids": photo_ids})


async def test_a_link_shows_its_folder_to_anyone_holding_it(
    visitor, summer, create_share
):
    share = await create_share(summer["id"])

    response = await visitor.get(f"/s/{share['token']}")

    assert response.status_code == 200
    gallery = response.json()
    assert gallery["name"] == "Summer"
    assert gallery["expires_at"] is None
    assert filenames(gallery) == ["a.jpg", "b.jpg", "c.jpg"]


async def test_a_gallery_is_never_kept_by_the_browser(visitor, summer, create_share):
    share = await create_share(summer["id"])

    response = await visitor.get(f"/s/{share['token']}")

    assert response.headers["cache-control"] == "no-store"


async def test_a_link_goes_by_its_title_when_it_has_one(visitor, summer, create_share):
    share = await create_share(summer["id"], title="Final sub 15")

    gallery = (await visitor.get(f"/s/{share['token']}")).json()

    assert gallery["name"] == "Final sub 15"


async def test_a_monetized_link_tells_what_its_photos_cost(
    admin, visitor, summer, create_share
):
    prices = {"price_per_photo": 150, "discount_from": 10, "discount_percent": 20}
    await admin.put("/prices", json=prices)
    monetized = await create_share(summer["id"], monetized=True)
    free = await create_share(summer["id"])

    assert (await visitor.get(f"/s/{monetized['token']}")).json()["prices"] == prices
    assert (await visitor.get(f"/s/{free['token']}")).json()["prices"] is None


async def test_a_link_tells_its_day_place_and_cover(visitor, summer, create_share):
    cover = summer["photos"]["c.jpg"]["id"]
    share = await create_share(
        summer["id"], event_date="2026-11-16", place="Gym", cover_ids=[cover]
    )

    gallery = (await visitor.get(f"/s/{share['token']}")).json()

    assert gallery["event_date"] == "2026-11-16"
    assert gallery["place"] == "Gym"
    assert gallery["cover_ids"] == [cover]


async def test_a_link_without_a_cover_is_stood_for_by_its_first_photos(
    visitor, summer, create_share
):
    share = await create_share(summer["id"])

    gallery = (await visitor.get(f"/s/{share['token']}")).json()

    assert gallery["cover_ids"] == share["photo_ids"][:4]


async def test_a_link_does_not_show_photos_added_to_its_folder_later(
    visitor, summer, create_share, store_photo
):
    share = await create_share(summer["id"])

    await store_photo(summer["id"], "d.jpg")

    gallery = (await visitor.get(f"/s/{share['token']}")).json()
    assert filenames(gallery) == ["a.jpg", "b.jpg", "c.jpg"]


async def test_a_link_to_a_selection_shows_only_those_photos(
    visitor, summer, create_share, store_photo
):
    chosen = [summer["photos"]["c.jpg"]["id"], summer["photos"]["a.jpg"]["id"]]
    share = await create_share(summer["id"], photo_ids=chosen)
    await store_photo(summer["id"], "d.jpg")

    gallery = (await visitor.get(f"/s/{share['token']}")).json()

    assert filenames(gallery) == ["a.jpg", "c.jpg"]


async def test_a_link_tells_when_it_ends(visitor, summer, create_share):
    expires_at = datetime.now(timezone.utc) + timedelta(hours=1)
    share = await create_share(summer["id"], expires_at=expires_at.isoformat())

    gallery = (await visitor.get(f"/s/{share['token']}")).json()

    assert datetime.fromisoformat(gallery["expires_at"]) == datetime.fromisoformat(
        share["expires_at"]
    )


async def test_image_addresses_of_a_link_die_no_later_than_the_link(
    visitor, summer, create_share
):
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)
    share = await create_share(summer["id"], expires_at=expires_at.isoformat())

    gallery = (await visitor.get(f"/s/{share['token']}")).json()

    for photo in gallery["photos"]:
        for url in (photo["thumb_url"], photo["preview_url"]):
            # seconds the storage keeps honouring the address
            [lifetime] = parse_qs(urlparse(url).query)["X-Amz-Expires"]
            assert 0 < int(lifetime) <= 300


async def test_a_token_that_was_never_handed_out_shows_nothing(visitor):
    assert (await visitor.get("/s/no-such-token")).status_code == 404


async def test_a_revoked_link_stops_everything_at_once(
    admin, visitor, summer, create_share
):
    share = await create_share(summer["id"])
    source = f"/s/{share['token']}"
    photo_id = summer["photos"]["a.jpg"]["id"]

    await admin.delete(f"/shares/{share['id']}")

    assert (await visitor.get(source)).status_code == 404
    download = await visitor.get(f"{source}/photos/{photo_id}/download")
    assert download.status_code == 404
    assert (await zip_of(visitor, source, [photo_id])).status_code == 404


async def test_an_expired_link_stops_everything_at_once(visitor, summer, create_share):
    expires_at = datetime.now(timezone.utc) + timedelta(hours=1)
    share = await create_share(summer["id"], expires_at=expires_at.isoformat())
    source = f"/s/{share['token']}"
    photo_id = summer["photos"]["a.jpg"]["id"]

    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    await db.shares.update_one(
        {"_id": ObjectId(share["id"])}, {"$set": {"expires_at": past}}
    )

    assert (await visitor.get(source)).status_code == 404
    download = await visitor.get(f"{source}/photos/{photo_id}/download")
    assert download.status_code == 404
    assert (await zip_of(visitor, source, [photo_id])).status_code == 404


async def test_downloading_a_photo_sends_the_browser_to_its_original(
    visitor, summer, create_share
):
    share = await create_share(summer["id"])
    photo_id = summer["photos"]["a.jpg"]["id"]

    download = await visitor.get(f"/s/{share['token']}/photos/{photo_id}/download")

    assert download.status_code == 307
    target = urlparse(download.headers["location"])
    assert target.path.endswith(storage.original_key(photo_id))
    query = parse_qs(target.query)
    # saved under the name the photo was uploaded with
    assert "a.jpg" in query["response-content-disposition"][0]
    # the address is used right away: it lives one minute
    assert query["X-Amz-Expires"] == ["60"]


async def test_only_photos_the_link_covers_can_be_downloaded(
    visitor, summer, create_folder, store_photo, create_share
):
    chosen = summer["photos"]["a.jpg"]["id"]
    left_out = summer["photos"]["b.jpg"]["id"]
    winter = await create_folder("Winter")
    elsewhere = (await store_photo(winter["id"]))["id"]
    share = await create_share(summer["id"], photo_ids=[chosen])
    source = f"/s/{share['token']}"

    for photo_id in (left_out, elsewhere, MISSING, "not-an-id"):
        download = await visitor.get(f"{source}/photos/{photo_id}/download")
        assert download.status_code == 404

    assert (await visitor.get(f"{source}/photos/{chosen}/download")).status_code == 307


async def test_a_zip_holds_the_originals_of_the_chosen_photos(
    visitor, summer, create_share
):
    share = await create_share(summer["id"])
    chosen = [summer["photos"]["c.jpg"]["id"], summer["photos"]["a.jpg"]["id"]]

    response = await zip_of(visitor, f"/s/{share['token']}", chosen)

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/zip"
    # named after the folder
    assert "Summer.zip" in response.headers["content-disposition"]
    archive = ZipFile(io.BytesIO(response.content))
    assert archive.namelist() == ["a.jpg", "c.jpg"]
    # byte for byte the files that were uploaded: a.jpg is 62 px wide
    assert archive.read("a.jpg") == jpeg(62, 48).getvalue()
    assert archive.read("c.jpg") == jpeg(61, 48).getvalue()


async def test_a_zip_leaves_out_photos_the_link_does_not_cover(
    visitor, summer, create_share
):
    chosen = summer["photos"]["a.jpg"]["id"]
    left_out = summer["photos"]["b.jpg"]["id"]
    share = await create_share(summer["id"], photo_ids=[chosen])
    source = f"/s/{share['token']}"

    mixed = await zip_of(visitor, source, [chosen, left_out])
    only_left_out = await zip_of(visitor, source, [left_out])

    assert ZipFile(io.BytesIO(mixed.content)).namelist() == ["a.jpg"]
    assert only_left_out.status_code == 404


async def test_photos_with_the_same_name_do_not_overwrite_each_other_in_a_zip(
    visitor, create_folder, store_photo, create_share
):
    folder = await create_folder("Summer")
    first = await store_photo(folder["id"], "a.jpg")
    second = await store_photo(folder["id"], "a.jpg")
    share = await create_share(folder["id"])

    response = await zip_of(
        visitor, f"/s/{share['token']}", [first["id"], second["id"]]
    )

    assert ZipFile(io.BytesIO(response.content)).namelist() == ["a.jpg", "a (2).jpg"]


async def test_a_monetized_link_shows_watermarked_photos_with_their_tint(
    visitor, summer, create_share
):
    share = await create_share(summer["id"], monetized=True)

    response = await visitor.get(f"/s/{share['token']}")

    gallery = response.json()
    assert gallery["monetized"] is True
    assert filenames(gallery) == ["a.jpg", "b.jpg", "c.jpg"]
    for photo in gallery["photos"]:
        assert storage.protected_thumb_key(photo["id"]) in photo["thumb_url"]
        assert storage.protected_preview_key(photo["id"]) in photo["preview_url"]
        # the photos of the fixture are wider than tall: 40 cells across
        assert photo["tint"]["width"] == 40
        assert len(photo["tint"]["data"]) > 0


async def test_a_monetized_link_names_no_clean_file_anywhere(
    visitor, summer, create_share
):
    share = await create_share(summer["id"], monetized=True)

    answer = (await visitor.get(f"/s/{share['token']}")).text

    for photo in summer["photos"].values():
        for key in (storage.original_key, storage.thumb_key, storage.preview_key):
            assert key(photo["id"]) not in answer


async def test_a_monetized_link_lets_nothing_be_downloaded(
    visitor, summer, create_share
):
    share = await create_share(summer["id"], monetized=True)
    source = f"/s/{share['token']}"
    photo_id = summer["photos"]["a.jpg"]["id"]

    download = await visitor.get(f"{source}/photos/{photo_id}/download")
    archive = await zip_of(visitor, source, [photo_id])

    assert download.status_code == 403
    assert "location" not in download.headers
    assert archive.status_code == 403
    assert archive.headers["content-type"] != "application/zip"


async def test_the_cover_of_a_monetized_link_is_shown_as_it_is(
    visitor, summer, create_share
):
    sample = summer["photos"]["b.jpg"]["id"]
    share = await create_share(summer["id"], monetized=True, cover_ids=[sample])

    response = await visitor.get(f"/s/{share['token']}")

    shown = {photo["filename"]: photo for photo in response.json()["photos"]}
    assert shown["b.jpg"]["free"] is True
    assert storage.thumb_key(sample) in shown["b.jpg"]["thumb_url"]
    assert storage.preview_key(sample) in shown["b.jpg"]["preview_url"]
    assert shown["b.jpg"]["tint"] is None
    # the rest stays watermarked, and none of its clean files is named
    for name in ("a.jpg", "c.jpg"):
        photo = shown[name]
        assert photo["free"] is False
        assert storage.protected_thumb_key(photo["id"]) in photo["thumb_url"]
        assert photo["tint"] is not None
        for key in (storage.original_key, storage.thumb_key, storage.preview_key):
            assert key(photo["id"]) not in response.text


async def test_a_monetized_link_shows_its_first_sample_watermarked_too(
    visitor, summer, create_share
):
    sample = summer["photos"]["b.jpg"]["id"]
    monetized = await create_share(summer["id"], monetized=True, cover_ids=[sample])
    plain = await create_share(summer["id"], cover_ids=[sample])

    shown = (await visitor.get(f"/s/{monetized['token']}")).json()
    free = (await visitor.get(f"/s/{plain['token']}")).json()

    assert storage.protected_thumb_key(sample) in shown["marked_sample_url"]
    assert free["marked_sample_url"] is None


async def test_the_cover_of_a_monetized_link_can_be_downloaded(
    visitor, summer, create_share
):
    sample = summer["photos"]["b.jpg"]["id"]
    paid = summer["photos"]["a.jpg"]["id"]
    share = await create_share(summer["id"], monetized=True, cover_ids=[sample])
    source = f"/s/{share['token']}"

    assert (await visitor.get(f"{source}/photos/{sample}/download")).status_code == 307
    assert (await visitor.get(f"{source}/photos/{paid}/download")).status_code == 403
    # a ZIP of everything holds the sample alone
    everything = [photo["id"] for photo in summer["photos"].values()]
    archive = await zip_of(visitor, source, everything)
    assert ZipFile(io.BytesIO(archive.content)).namelist() == ["b.jpg"]
    # and one of what is not free is refused
    assert (await zip_of(visitor, source, [paid])).status_code == 403


async def test_a_photo_taken_off_the_cover_stops_being_free_at_once(
    admin, visitor, summer, create_share
):
    sample = summer["photos"]["b.jpg"]["id"]
    share = await create_share(summer["id"], monetized=True, cover_ids=[sample])
    download = f"/s/{share['token']}/photos/{sample}/download"
    assert (await visitor.get(download)).status_code == 307

    await admin.put(f"/shares/{share['id']}", json={"monetized": True})

    assert (await visitor.get(download)).status_code == 403
    gallery = (await visitor.get(f"/s/{share['token']}")).json()
    assert [photo["free"] for photo in gallery["photos"]] == [False, False, False]


async def test_a_plain_link_shows_clean_photos_and_no_tint(
    visitor, summer, create_share
):
    share = await create_share(summer["id"])

    gallery = (await visitor.get(f"/s/{share['token']}")).json()

    assert gallery["monetized"] is False
    for photo in gallery["photos"]:
        assert storage.thumb_key(photo["id"]) in photo["thumb_url"]
        assert storage.preview_key(photo["id"]) in photo["preview_url"]
        assert photo["tint"] is None
        assert photo["free"] is True


async def test_monetizing_a_link_changes_what_it_shows_at_once(
    admin, visitor, summer, create_share
):
    share = await create_share(summer["id"])
    source = f"/s/{share['token']}"
    photo_id = summer["photos"]["a.jpg"]["id"]
    download = f"{source}/photos/{photo_id}/download"
    assert (await visitor.get(download)).status_code == 307

    await admin.put(f"/shares/{share['id']}", json={"monetized": True})

    assert (await visitor.get(source)).json()["monetized"] is True
    assert (await visitor.get(download)).status_code == 403

    await admin.put(f"/shares/{share['id']}", json={"monetized": False})

    assert (await visitor.get(source)).json()["monetized"] is False
    assert (await visitor.get(download)).status_code == 307


async def test_a_monetized_link_to_a_selection_shows_only_those_photos(
    visitor, summer, create_share
):
    chosen = [summer["photos"]["a.jpg"]["id"]]
    share = await create_share(summer["id"], photo_ids=chosen, monetized=True)

    gallery = (await visitor.get(f"/s/{share['token']}")).json()

    assert filenames(gallery) == ["a.jpg"]
    assert gallery["photos"][0]["tint"] is not None
