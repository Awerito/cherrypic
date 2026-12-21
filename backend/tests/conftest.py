import asyncio
import io
import itertools
import os
import random
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

# each parallel worker gets a database and a bucket of its own, set before
# the app reads them: "cherrypic_test" becomes "cherrypic_gw3_test"
worker = os.environ.get("PYTEST_XDIST_WORKER")
if worker:
    db, bucket = os.environ["MONGO_DB"], os.environ["S3_BUCKET"]
    os.environ["MONGO_DB"] = f"{db.removesuffix('_test')}_{worker}_test"
    os.environ["S3_BUCKET"] = f"{bucket.removesuffix('-test')}-{worker}-test"

import pytest
from httpx import ASGITransport, AsyncClient
from PIL import Image

from app.core import clock, config, database
from app.main import app
from app.services import mail, orders, storage, watermark
from tests.reset import reset_stores

# every test starts by emptying the database and the bucket: refuse to run
# against any that is not the suite's own
assert config.MONGO_DB.endswith("_test"), f"not a test database: {config.MONGO_DB}"
assert config.S3_BUCKET.endswith("-test"), f"not a test bucket: {config.S3_BUCKET}"


@pytest.fixture(scope="session", autouse=True)
async def indexes():
    """Make sure the indexes exist, once for the whole run."""
    await database.ensure_indexes()


@pytest.fixture(autouse=True)
def ticking_clock(monkeypatch):
    """Keep two moments the backend reads from ever being the same.

    Mongo keeps a moment to the millisecond: two things made within one
    would be listed, newest first, in either order.
    """
    read = clock.now
    last = datetime.min.replace(tzinfo=timezone.utc)

    def now() -> datetime:
        nonlocal last
        last = max(read(), last + timedelta(milliseconds=1))
        return last

    monkeypatch.setattr(clock, "now", now)


@pytest.fixture(autouse=True)
def seeded_marks(monkeypatch):
    """Lay the watermark the same way on every run.

    The first mark of a test is drawn from seed 0, the next from seed 1, and
    so on: no two are alike, and what a test measures on one never changes.
    """
    seeds = itertools.count()
    seeded = SimpleNamespace(Random=lambda: random.Random(next(seeds)))
    monkeypatch.setattr(watermark, "random", seeded)


@pytest.fixture
def sent(monkeypatch):
    """Stands in for Gmail: keeps the emails sent, as (to, subject, body)."""
    emails = []
    monkeypatch.setattr(mail, "send", lambda *email: emails.append(email))
    return emails


@pytest.fixture(autouse=True)
async def empty_stores(indexes, sent):
    """Empty the database and the bucket before each test.

    Before and not after, so what a failed test left behind can be looked at.
    The ZIPs an earlier test left being made, and the emails they send, are
    let finish first: they would write into the stores of this one. Gmail is
    stood in for already, so nothing is sent from the suite.
    """
    while orders.making:
        await asyncio.gather(*orders.making, return_exceptions=True)
    # what those sent was the earlier test's
    sent.clear()
    await reset_stores()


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


@pytest.fixture
async def summer(create_folder, store_photo):
    """A folder with three photos, a.jpg to c.jpg, each with different bytes."""
    folder = await create_folder("Summer")
    photos = {}
    for width, name in enumerate(("b.jpg", "c.jpg", "a.jpg"), start=60):
        photos[name] = await store_photo(folder["id"], name, jpeg(width, 48))
    return folder | {"photos": photos}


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
