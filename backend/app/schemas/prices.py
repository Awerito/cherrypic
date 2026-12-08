from typing import Annotated, Self

from pydantic import BaseModel, Field, model_validator

from app.services import pricing


class Prices(BaseModel):
    """What photos cost: one price each, less a discount from a number of them."""

    # in Chilean pesos
    price_per_photo: Annotated[int, Field(ge=1)]
    # how many photos a purchase needs for the discount
    discount_from: Annotated[int, Field(ge=pricing.MINIMUM_PHOTOS)]
    discount_percent: Annotated[int, Field(ge=0, le=99)]

    @model_validator(mode="after")
    def payable(self) -> Self:
        """Refuse prices that let a purchase come under what Flow takes."""
        for photos in (pricing.MINIMUM_PHOTOS, self.discount_from):
            if pricing.total(self.model_dump(), photos) < pricing.MINIMUM_AMOUNT:
                raise ValueError(
                    f"{photos} photos would cost less than "
                    f"{pricing.MINIMUM_AMOUNT} CLP, the least Flow takes"
                )
        return self
