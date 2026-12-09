from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field


class OrderIn(BaseModel):
    """A purchase a visitor asks for, of photos of the link they hold."""

    photo_ids: Annotated[list[str], Field(min_length=1)]
    # where the purchase is told: Flow sends its receipt there
    email: EmailStr
    # drawn by the browser once per purchase: the same purchase asked for
    # again, by a second click or a retry, comes back as the one opened first
    key: Annotated[str, Field(min_length=16, max_length=64)]


class OrderStarted(BaseModel):
    """A purchase that waits to be paid."""

    # the order's own address: /orders/<token>
    token: str
    # where the buyer pays, at Flow
    pay_url: str


class PurchaseOut(BaseModel):
    """A purchase as the admin sees it."""

    # the order's own address: /orders/<token>
    token: str
    status: Literal["pending", "paid", "rejected", "cancelled"]
    title: str
    photo_count: int
    # in Chilean pesos
    amount: int
    email: str
    created_at: datetime
    paid_at: datetime | None
    # downloads the ZIP of the photos bought, as its buyer gets it: null until
    # the order is paid and its ZIP is kept. Valid an hour
    download_url: str | None


class OrderOut(BaseModel):
    """A purchase as its buyer sees it."""

    status: Literal["pending", "paid", "rejected", "cancelled"]
    # what the photos were bought from: the link's title, or its folder's name
    title: str
    # in Chilean pesos
    amount: int
    photo_count: int
    # downloads the ZIP of the photos bought: null until the order is paid
    # and its ZIP is ready. Valid an hour; the page asks again for a new one
    download_url: str | None
