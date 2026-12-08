from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field


class OrderIn(BaseModel):
    """A purchase a visitor asks for, of photos of the link they hold."""

    photo_ids: Annotated[list[str], Field(min_length=1)]
    # where the purchase is told: Flow sends its receipt there
    email: EmailStr


class OrderStarted(BaseModel):
    """A purchase that waits to be paid."""

    # the order's own address: /orders/<token>
    token: str
    # where the buyer pays, at Flow
    pay_url: str


class OrderOut(BaseModel):
    """A purchase as its buyer sees it."""

    status: Literal["pending", "paid", "rejected", "cancelled"]
    # in Chilean pesos
    amount: int
    photo_count: int
