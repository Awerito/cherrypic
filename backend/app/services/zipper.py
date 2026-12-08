from collections.abc import Iterable, Iterator
from pathlib import PurePath
from zipfile import ZIP_STORED, ZipFile

from app.services import storage

# bytes read from storage per step
CHUNK = 1024 * 1024


class _Sink:
    """Write-only file that keeps what ZipFile writes until it is taken."""

    def __init__(self):
        self._pending = bytearray()

    def write(self, data) -> int:
        self._pending += data
        return len(data)

    def flush(self):
        pass

    def take(self) -> bytes:
        data = bytes(self._pending)
        self._pending.clear()
        return data


def unique_names(filenames: Iterable[str]) -> list[str]:
    """Rename repeated filenames so no archive entry overwrites another.

    The second "a.jpg" becomes "a (2).jpg", the third "a (3).jpg".
    """
    # ponytail: a generated name can still collide with a file really named
    # "a (2).jpg", track every emitted name if that ever shows up
    seen: dict[str, int] = {}
    names = []
    for filename in filenames:
        seen[filename] = seen.get(filename, 0) + 1
        if seen[filename] > 1:
            path = PurePath(filename)
            filename = f"{path.stem} ({seen[path.name]}){path.suffix}"
        names.append(filename)
    return names


def write_zip(photos: list[dict], fileobj):
    """Write a ZIP of the photo originals into a writable binary file."""
    for chunk in zip_photos(photos):
        fileobj.write(chunk)


def zip_photos(photos: list[dict]) -> Iterator[bytes]:
    """Yield a ZIP of the photo originals, built while it is being sent."""
    sink = _Sink()
    names = unique_names(photo["filename"] for photo in photos)
    # ZIP_STORED: photos are already compressed, deflating them wastes CPU
    with ZipFile(sink, "w", ZIP_STORED) as archive:
        for photo, name in zip(photos, names):
            body = storage.open_stream(storage.original_key(photo["_id"]))
            with archive.open(name, "w") as entry:
                for chunk in body.iter_chunks(CHUNK):
                    entry.write(chunk)
                    yield sink.take()
    # the central directory, written when the archive closes
    yield sink.take()
