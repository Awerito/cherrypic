import io

import pytest
from httpx import ASGITransport, AsyncClient
from PIL import Image

from app.core import config, database
from app.main import app
from app.services import storage

# every test starts by emptying the database and the bucket: refuse to run
# against any that is not the suite's own
assert config.MONGO_DB.endswith("_test"), f"not a test database: {config.MONGO_DB}"
assert config.S3_BUCKET.endswith("-test"), f"not a test bucket: {config.S3_BUCKET}"

COLLECTIONS = ("folders", "photos", "shares")


@pytest.fixture(scope="session", autouse=True)
async def stores():
    """Make sure the bucket and the indexes exist, once for the whole run."""
    existing = [bucket["Name"] for bucket in storage.s3.list_buckets()["Buckets"]]
    if config.S3_BUCKET not in existing:
        storage.s3.create_bucket(Bucket=config.S3_BUCKET)
    await database.ensure_indexes()


@pytest.fixture(autouse=True)
async def empty_stores(stores):
    """Empty the database and the bucket before each test.

    Before and not after, so what a failed test left behind can be looked at.
    """
    for collection in COLLECTIONS:
        await database.db[collection].delete_many({})
    storage.delete_many(stored_keys())


def stored_keys() -> list[str]:
    """List the key of every object in the bucket."""
    pages = storage.s3.get_paginator("list_objects_v2").paginate(
        Bucket=config.S3_BUCKET
    )
    return [item["Key"] for page in pages for item in page.get("Contents", [])]


def client() -> AsyncClient:
    """Open a client that calls the app in-process, with no server in between."""
    # https, or the client would not send back the session cookie, which is
    # marked for HTTPS only
    return AsyncClient(transport=ASGITransport(app=app), base_url="https://test/api")


@pytest.fixture
async def visitor():
    """A client without a session, as anyone on the internet."""
    async with client() as visitor:
        yield visitor


@pytest.fixture
async def admin():
    """A client with an admin session."""
    async with client() as admin:
        login = await admin.post("/login", json={"password": config.ADMIN_PASSWORD})
        assert login.status_code == 204
        yield admin


def jpeg(
    width: int = 64, height: int = 48, orientation: int | None = None
) -> io.BytesIO:
    """Build a valid JPEG in memory.

    orientation is the EXIF flag a camera sets to say how to turn the picture.
    """
    exif = Image.Exif()
    if orientation:
        # 0x0112 is the EXIF tag "Orientation"
        exif[0x0112] = orientation
    file = io.BytesIO()
    Image.new("RGB", (width, height), "teal").save(file, "JPEG", exif=exif)
    file.seek(0)
    return file


def stored_image(key: str) -> Image.Image:
    """Open an image kept in the bucket."""
    file = io.BytesIO()
    storage.download(key, file)
    file.seek(0)
    return Image.open(file)


@pytest.fixture
def create_folder(admin):
    """Return a function that creates a folder and returns it."""

    async def create(name: str) -> dict:
        created = await admin.post("/folders", json={"name": name})
        assert created.status_code == 200
        return created.json()

    return create


@pytest.fixture
def store_photo(admin):
    """Return a function that stores a photo in a folder and returns it."""

    async def store(
        folder_id: str, filename: str = "photo.jpg", file: io.BytesIO | None = None
    ) -> dict:
        photo_id = await register_photo(admin, folder_id, filename)
        send_file(photo_id, file or jpeg())
        completed = await admin.post(f"/photos/{photo_id}/complete")
        assert completed.status_code == 200
        return completed.json()

    return store


async def register_photo(admin, folder_id: str, filename: str = "photo.jpg") -> str:
    """Register a photo whose file has not been sent yet. Returns its id."""
    registered = await admin.post(
        f"/folders/{folder_id}/photos",
        json={"filename": filename, "content_type": "image/jpeg"},
    )
    assert registered.status_code == 200
    return registered.json()["id"]


def send_file(photo_id: str, file: io.BytesIO):
    """Put the file of a registered photo in the bucket.

    The browser sends it to the upload URL, an address of the storage as seen
    from outside the containers: here it is written straight into the bucket.
    """
    storage.put(storage.original_key(photo_id), file, "image/jpeg")


@pytest.fixture
def create_share(admin):
    """Return a function that creates a share link and returns it."""

    async def create(folder_id: str, **body) -> dict:
        created = await admin.post(f"/folders/{folder_id}/shares", json=body)
        assert created.status_code == 200
        return created.json()

    return create
