import asyncio
import secrets

import pytest

from app.core import config, versions
from app.core.database import db
from app.services import flow
from tests.conftest import jpeg

# a domain email-validator takes: it refuses reserved ones such as .test.
# Nothing is ever sent from the suite
BUYER = "buyer@cherrypic.cl"


class FakeFlow:
    """Stands in for Flow: keeps the payments it opened, as Flow tells them."""

    def __init__(self):
        # by the token Flow gives each payment
        self.payments = {}
        # what the backend asked to open, last first
        self.asked = []

    async def create_payment(self, order_id, subject, amount, email, **urls):
        flow_token = f"flow-{order_id}"
        self.payments[flow_token] = {
            "commerceOrder": order_id,
            "status": flow.PENDING,
            "amount": str(amount),
        }
        self.asked.insert(0, {"amount": amount, "email": email, **urls})
        return flow_token, f"https://flow.test/pay?token={flow_token}"

    async def payment_status(self, flow_token):
        return self.payments[flow_token]

    def settle(self, order_token, status, amount=None):
        """Make the payment of an order end as Flow would tell it."""
        payment = self.payments[f"flow-{order_token}"]
        payment["status"] = status
        if amount is not None:
            payment["amount"] = str(amount)


@pytest.fixture
def fake_flow(monkeypatch):
    fake = FakeFlow()
    monkeypatch.setattr(flow, "create_payment", fake.create_payment)
    monkeypatch.setattr(flow, "payment_status", fake.payment_status)
    return fake


@pytest.fixture
async def event(create_folder, store_photo, create_share):
    """A monetized link to six photos, the first of them its free sample."""
    folder = await create_folder("Event")
    ids = [
        (await store_photo(folder["id"], f"{n}.jpg", jpeg(60 + n, 48)))["id"]
        for n in range(6)
    ]
    share = await create_share(folder["id"], monetized=True, cover_ids=[ids[0]])
    return {"path": f"/s/{share['token']}", "sample": ids[0], "sold": ids[1:]}


async def order(visitor, event, photo_ids, email=BUYER, key=None):
    """Ask for a purchase, as a new one unless a key of an earlier one is given."""
    return await visitor.post(
        f"{event['path']}/orders",
        json={
            "photo_ids": photo_ids,
            "email": email,
            "key": key or secrets.token_urlsafe(16),
        },
    )


async def test_a_purchase_of_photos_opens_a_payment_at_flow(visitor, event, fake_flow):
    answer = await order(visitor, event, event["sold"][:4])

    assert answer.status_code == 200
    started = answer.json()
    assert started["pay_url"] == f"https://flow.test/pay?token=flow-{started['token']}"
    asked = fake_flow.asked[0]
    # 4 photos at 100 CLP, the default price
    assert asked["amount"] == 400
    assert asked["email"] == BUYER
    assert asked["url_confirmation"] == f"{config.APP_ORIGIN}/api/flow/confirmation"
    assert (
        asked["url_return"]
        == f"{config.APP_ORIGIN}/api/orders/{started['token']}/return"
    )
    stored = await db.orders.find_one({"token": started["token"]})
    assert stored["status"] == "pending"
    assert stored["schema_version"] == versions.ORDERS
    shown = (await visitor.get(f"/orders/{started['token']}")).json()
    assert shown == {"status": "pending", "amount": 400, "photo_count": 4}


async def test_the_price_follows_the_prices_the_admin_set(
    admin, visitor, event, fake_flow
):
    prices = {"price_per_photo": 200, "discount_from": 5, "discount_percent": 10}
    await admin.put("/prices", json=prices)

    await order(visitor, event, event["sold"])

    # 5 photos at 200 less 10%
    assert fake_flow.asked[0]["amount"] == 900


async def test_a_photo_asked_for_twice_is_bought_once(visitor, event, fake_flow):
    photos = event["sold"][:4] + event["sold"][:1]

    answer = await order(visitor, event, photos)

    shown = (await visitor.get(f"/orders/{answer.json()['token']}")).json()
    assert shown["photo_count"] == 4


async def test_a_purchase_holds_4_photos_at_least(visitor, event, fake_flow):
    assert (await order(visitor, event, event["sold"][:3])).status_code == 422
    assert fake_flow.asked == []


async def test_free_samples_are_not_sold(visitor, event, fake_flow):
    photos = event["sold"][:3] + [event["sample"]]

    assert (await order(visitor, event, photos)).status_code == 422


async def test_only_photos_the_link_shows_are_sold(visitor, event, fake_flow):
    photos = event["sold"][:3] + ["0123456789abcdef01234567"]

    assert (await order(visitor, event, photos)).status_code == 404


async def test_a_free_link_sells_nothing(visitor, summer, create_share, fake_flow):
    share = await create_share(summer["id"])
    photos = list(summer["photos"].values())
    answer = await visitor.post(
        f"/s/{share['token']}/orders",
        json={
            "photo_ids": [photo["id"] for photo in photos],
            "email": BUYER,
            "key": secrets.token_urlsafe(16),
        },
    )

    assert answer.status_code == 409


async def test_a_purchase_needs_an_email(visitor, event, fake_flow):
    answer = await order(visitor, event, event["sold"][:4], email="not an email")

    assert answer.status_code == 422


async def test_coming_back_from_flow_finds_the_purchase_paid(visitor, event, fake_flow):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    fake_flow.settle(token, flow.PAID)

    back = await visitor.get(f"/orders/{token}/return")

    assert back.status_code == 303
    assert back.headers["location"] == f"{config.APP_ORIGIN}/orders/{token}"
    assert (await visitor.get(f"/orders/{token}")).json()["status"] == "paid"
    stored = await db.orders.find_one({"token": token})
    assert stored["paid_at"] is not None


async def test_flow_confirming_a_payment_marks_the_purchase_paid(
    visitor, event, fake_flow
):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    fake_flow.settle(token, flow.PAID)

    told = await visitor.post("/flow/confirmation", data={"token": f"flow-{token}"})

    assert told.status_code == 200
    assert (await visitor.get(f"/orders/{token}")).json()["status"] == "paid"


async def test_a_payment_for_another_amount_does_not_pay_the_purchase(
    visitor, event, fake_flow
):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    fake_flow.settle(token, flow.PAID, amount=1)

    await visitor.post("/flow/confirmation", data={"token": f"flow-{token}"})

    assert (await visitor.get(f"/orders/{token}")).json()["status"] == "pending"


async def test_a_rejected_payment_is_told_on_the_purchase(visitor, event, fake_flow):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    fake_flow.settle(token, flow.REJECTED)

    await visitor.get(f"/orders/{token}/return")

    assert (await visitor.get(f"/orders/{token}")).json()["status"] == "rejected"


async def test_a_purchase_asked_again_opens_no_second_payment(
    visitor, event, fake_flow
):
    key = secrets.token_urlsafe(16)
    first = (await order(visitor, event, event["sold"][:4], key=key)).json()

    again = (await order(visitor, event, event["sold"][:4], key=key)).json()

    assert again == first
    assert len(fake_flow.asked) == 1
    assert await db.orders.count_documents({}) == 1


async def test_a_purchase_asked_twice_at_once_is_one_order(visitor, event, fake_flow):
    key = secrets.token_urlsafe(16)

    answers = await asyncio.gather(
        order(visitor, event, event["sold"][:4], key=key),
        order(visitor, event, event["sold"][:4], key=key),
    )

    assert answers[0].json() == answers[1].json()
    assert await db.orders.count_documents({}) == 1


async def test_flow_telling_a_payment_twice_changes_nothing_the_second_time(
    visitor, event, fake_flow
):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    fake_flow.settle(token, flow.PAID)
    await visitor.post("/flow/confirmation", data={"token": f"flow-{token}"})
    paid_at = (await db.orders.find_one({"token": token}))["paid_at"]

    told = await visitor.post("/flow/confirmation", data={"token": f"flow-{token}"})

    assert told.status_code == 200
    assert (await db.orders.find_one({"token": token}))["paid_at"] == paid_at


async def test_a_paid_purchase_stays_paid(visitor, event, fake_flow):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    fake_flow.settle(token, flow.PAID)
    await visitor.get(f"/orders/{token}/return")
    fake_flow.settle(token, flow.CANCELLED)

    await visitor.post("/flow/confirmation", data={"token": f"flow-{token}"})

    assert (await visitor.get(f"/orders/{token}")).json()["status"] == "paid"


async def test_an_order_never_made_shows_nothing(visitor):
    assert (await visitor.get("/orders/no-such-order")).status_code == 404
    told = await visitor.post("/flow/confirmation", data={"token": "no-such-payment"})
    assert told.status_code == 404
