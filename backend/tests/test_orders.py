import asyncio
import secrets
import threading

import pytest

import io
from zipfile import ZipFile

from app.core import config, versions
from app.core.database import db
from app.services import flow, orders, storage
from tests.conftest import jpeg
from tests.reset import stored_keys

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
    assert shown == {
        "status": "pending",
        "title": "Event",
        "amount": 400,
        "photo_count": 4,
        "download_url": None,
    }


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


async def test_the_admin_sees_every_purchase_the_newest_first(
    admin, visitor, event, fake_flow
):
    first = (await order(visitor, event, event["sold"][:4])).json()["token"]
    second = (await order(visitor, event, event["sold"][:5])).json()["token"]
    fake_flow.settle(second, flow.PAID)
    await visitor.get(f"/orders/{second}/return")
    await zips_made()

    listed = (await admin.get("/purchases")).json()

    assert [p["token"] for p in listed] == [second, first]
    moments = {"created_at": None, "paid_at": None, "download_url": None}
    assert listed[0] | moments == {
        "token": second,
        "status": "paid",
        "title": "Event",
        "photo_count": 5,
        "amount": 500,
        "email": BUYER,
        **moments,
    }
    assert listed[0]["paid_at"] and not listed[1]["paid_at"]
    # the admin downloads what was paid for, as its buyer does
    assert storage.bought_zip_key(second) in listed[0]["download_url"]
    assert listed[1]["download_url"] is None


async def test_only_the_admin_sees_the_purchases(visitor):
    assert (await visitor.get("/purchases")).status_code == 401


async def zips_made():
    """Wait for the ZIPs being made in the background, and the emails that
    go once they are kept."""
    while orders.making:
        await asyncio.gather(*orders.making)


@pytest.fixture
def held_zips(monkeypatch):
    """Hold every ZIP from being made until the test lets go.

    Returns what lets go. Left alone, whether a ZIP is made before or after
    its payment is told is down to which of the two is faster.
    """
    let_go = threading.Event()
    make = orders._upload_zip

    def held(*order):
        let_go.wait()
        make(*order)

    monkeypatch.setattr(orders, "_upload_zip", held)
    yield let_go
    # a test that failed before letting go leaves no thread waiting
    let_go.set()


def zip_names(key: str) -> list[str]:
    body = storage.s3.get_object(Bucket=config.S3_BUCKET, Key=key)["Body"].read()
    return ZipFile(io.BytesIO(body)).namelist()


async def test_the_zip_of_a_purchase_is_made_while_it_is_paid_and_not_handed(
    visitor, event, fake_flow
):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]

    await zips_made()

    assert storage.pending_zip_key(token) in stored_keys()
    assert storage.bought_zip_key(token) not in stored_keys()
    assert (await visitor.get(f"/orders/{token}")).json()["download_url"] is None


async def test_a_paid_purchase_hands_the_zip_of_the_photos_bought(
    visitor, event, fake_flow
):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    await zips_made()
    fake_flow.settle(token, flow.PAID)

    await visitor.get(f"/orders/{token}/return")

    url = (await visitor.get(f"/orders/{token}")).json()["download_url"]
    assert storage.bought_zip_key(token) in url
    assert zip_names(storage.bought_zip_key(token)) == [
        "1.jpg",
        "2.jpg",
        "3.jpg",
        "4.jpg",
    ]


async def test_a_purchase_paid_before_its_zip_is_made_gets_it_once_made(
    visitor, event, fake_flow, held_zips
):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    fake_flow.settle(token, flow.PAID)

    await visitor.get(f"/orders/{token}/return")
    assert (await visitor.get(f"/orders/{token}")).json()["download_url"] is None
    held_zips.set()
    await zips_made()

    assert (await visitor.get(f"/orders/{token}")).json()["download_url"]
    assert storage.bought_zip_key(token) in stored_keys()


async def test_what_was_bought_outlives_the_folder_it_came_from(
    admin, visitor, event, fake_flow
):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    await zips_made()
    fake_flow.settle(token, flow.PAID)
    await visitor.get(f"/orders/{token}/return")
    folder_id = (await db.orders.find_one({"token": token}))["folder_id"]

    assert (await admin.delete(f"/folders/{folder_id}")).status_code == 204

    assert zip_names(storage.bought_zip_key(token)) == [
        "1.jpg",
        "2.jpg",
        "3.jpg",
        "4.jpg",
    ]
    assert (await visitor.get(f"/orders/{token}")).json()["download_url"]


async def test_garage_drops_the_zips_left_unpaid_a_day():
    storage.expire_pending_zips()

    rules = storage.s3.get_bucket_lifecycle_configuration(Bucket=config.S3_BUCKET)
    assert rules["Rules"] == [
        {
            "ID": "unpaid-zips",
            "Status": "Enabled",
            "Filter": {"Prefix": "pending/"},
            "Expiration": {"Days": 1},
        }
    ]


async def test_a_restart_finishes_the_zip_of_a_paid_purchase(visitor, event, fake_flow):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    await zips_made()
    # as a restart in the middle leaves it: paid, its ZIP never finished
    storage.delete(storage.pending_zip_key(token))
    await db.orders.update_one(
        {"token": token}, {"$set": {"status": "paid", "zip_ready": False}}
    )

    await orders.resume()
    await zips_made()

    assert storage.bought_zip_key(token) in stored_keys()
    assert (await visitor.get(f"/orders/{token}")).json()["download_url"]


async def test_the_buyer_is_emailed_the_page_of_their_purchase_once_it_downloads(
    visitor, event, fake_flow, sent, held_zips
):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    # paid before its ZIP is made: the email waits for it
    fake_flow.settle(token, flow.PAID)
    await visitor.get(f"/orders/{token}/return")
    assert sent == []

    held_zips.set()
    await zips_made()

    [(to, subject, body)] = sent
    assert to == BUYER
    assert subject == "Your photos of Event are ready"
    assert "4 photos of Event, $400 CLP" in body
    assert f"{config.APP_ORIGIN}/orders/{token}\n" in body


async def test_an_unpaid_purchase_emails_nothing(visitor, event, fake_flow, sent):
    await order(visitor, event, event["sold"][:4])

    await zips_made()

    assert sent == []


async def test_the_buyer_is_emailed_once_however_often_flow_tells_the_payment(
    visitor, event, fake_flow, sent
):
    token = (await order(visitor, event, event["sold"][:4])).json()["token"]
    await zips_made()
    fake_flow.settle(token, flow.PAID)

    await asyncio.gather(
        visitor.get(f"/orders/{token}/return"),
        visitor.post("/flow/confirmation", data={"token": f"flow-{token}"}),
        visitor.post("/flow/confirmation", data={"token": f"flow-{token}"}),
    )
    await zips_made()

    assert len(sent) == 1
