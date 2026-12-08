import pytest

from app.core import versions
from app.core.database import db
from app.services import pricing

DEFAULT = {"price_per_photo": 100, "discount_from": 20, "discount_percent": 10}


@pytest.mark.parametrize("method", ["GET", "PUT"])
async def test_prices_are_for_the_admin_only(visitor, method):
    assert (await visitor.request(method, "/prices")).status_code == 401


async def test_photos_cost_100_each_and_10_percent_less_from_20_until_set(admin):
    assert (await admin.get("/prices")).json() == DEFAULT


async def test_the_admin_sets_what_photos_cost(admin):
    prices = {"price_per_photo": 150, "discount_from": 10, "discount_percent": 20}

    answer = await admin.put("/prices", json=prices)

    assert answer.status_code == 200
    assert (await admin.get("/prices")).json() == prices
    stored = await db.prices.find_one()
    assert stored["schema_version"] == versions.PRICES


async def test_prices_that_let_4_photos_cost_under_350_are_refused(admin):
    # 4 photos at 87 are 348 CLP, under the least Flow takes
    answer = await admin.put("/prices", json=DEFAULT | {"price_per_photo": 87})

    assert answer.status_code == 422
    assert (await admin.get("/prices")).json() == DEFAULT


async def test_a_discount_that_brings_its_photos_under_350_is_refused(admin):
    # 5 photos at 100 less 40% are 300 CLP
    prices = {"price_per_photo": 100, "discount_from": 5, "discount_percent": 40}

    assert (await admin.put("/prices", json=prices)).status_code == 422


async def test_a_purchase_has_4_photos_at_least(admin):
    prices = DEFAULT | {"discount_from": 3}

    assert (await admin.put("/prices", json=prices)).status_code == 422


@pytest.mark.parametrize(
    ("photos", "cost"), [(4, 400), (19, 1900), (20, 1800), (25, 2250)]
)
def test_the_discount_takes_off_every_photo_from_the_threshold_on(photos, cost):
    assert pricing.total(DEFAULT, photos) == cost


def test_half_a_peso_rounds_up():
    # 7 photos at 99 less 10% are 623.7 CLP
    prices = {"price_per_photo": 99, "discount_from": 4, "discount_percent": 10}

    assert pricing.total(prices, 7) == 624
