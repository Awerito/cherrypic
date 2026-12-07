from datetime import date
from typing import Annotated

from pydantic import BaseModel, StringConstraints

from app.schemas.shares import ShortText

# trimmed first, so a name made only of spaces counts as empty
EventName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]


class Announcement(BaseModel):
    """An event whose photos are still to come, told on the home page."""

    name: EventName
    # the day of the event
    event_date: date | None = None
    # where it takes place
    place: ShortText = ""
