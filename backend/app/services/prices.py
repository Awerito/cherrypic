from app.core import versions
from app.core.database import db
from app.schemas.prices import Prices

# the prices are one setting for the whole site, stored under this id
ID = "photos"
# what photos cost until the admin sets prices
DEFAULT = {"price_per_photo": 100, "discount_from": 20, "discount_percent": 10}


def to_out(prices: dict) -> Prices:
    return Prices(
        price_per_photo=prices["price_per_photo"],
        discount_from=prices["discount_from"],
        discount_percent=prices["discount_percent"],
    )


async def get() -> dict:
    """Return the prices of photos: as the admin set them, or the default."""
    return await db.prices.find_one({"_id": ID}) or DEFAULT


async def set(body: Prices) -> dict:
    """Store new prices in place of the ones before."""
    prices = {"_id": ID, "schema_version": versions.PRICES, **body.model_dump()}
    await db.prices.replace_one({"_id": ID}, prices, upsert=True)
    return prices
