from datetime import datetime, timezone


def to_stored(moment: datetime) -> datetime:
    """Cut a moment to the millisecond, which is all Mongo keeps of a date.

    A moment saved without this reads back different from what was saved.
    """
    return moment.replace(microsecond=moment.microsecond // 1000 * 1000)


def now() -> datetime:
    """Return the current UTC time, as precise as it can be stored."""
    return to_stored(datetime.now(timezone.utc))
