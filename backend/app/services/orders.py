import secrets

from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from app.core import clock, config, versions
from app.core.database import db
from app.schemas.orders import OrderOut
from app.services import flow, pricing, prices

# what an order becomes for each status Flow tells of its payment
STATUSES = {
    flow.PENDING: "pending",
    flow.PAID: "paid",
    flow.REJECTED: "rejected",
    flow.CANCELLED: "cancelled",
}


def to_out(order: dict) -> OrderOut:
    return OrderOut(
        status=order["status"],
        amount=order["amount"],
        photo_count=len(order["photo_ids"]),
    )


async def get(token: str) -> dict | None:
    return await db.orders.find_one({"token": token})


async def create(
    share_id: ObjectId, title: str, photo_ids: list[ObjectId], email: str, key: str
) -> dict:
    """Open a payment at Flow for some photos, and keep the order it pays.

    An order already opened under the same key is returned instead, and no
    second payment is opened. Nothing is kept when Flow refuses the payment:
    flow.create_payment raises first.
    """
    opened = await db.orders.find_one({"key": key})
    if opened:
        return opened
    token = secrets.token_urlsafe(16)
    amount = pricing.total(await prices.get(), len(photo_ids))
    flow_token, pay_url = await flow.create_payment(
        token,
        f"{len(photo_ids)} photos of {title}",
        amount,
        email,
        # Flow tells the backend, and sends the buyer back, through the
        # frontend, which hands /api on to the backend
        url_confirmation=f"{config.APP_ORIGIN}/api/flow/confirmation",
        url_return=f"{config.APP_ORIGIN}/api/orders/{token}/return",
    )
    order = {
        "schema_version": versions.ORDERS,
        "token": token,
        "key": key,
        "share_id": share_id,
        "photo_ids": photo_ids,
        "email": email,
        "amount": amount,
        "status": "pending",
        "flow_token": flow_token,
        # where the buyer pays: handed again when the purchase is asked again
        "pay_url": pay_url,
        "created_at": clock.now(),
        "paid_at": None,
    }
    try:
        await db.orders.insert_one(order)
    except DuplicateKeyError:
        # the same purchase asked twice at once: the first one kept is the
        # order. The payment opened here is never shown, and is never paid
        return await db.orders.find_one({"key": key})
    return order


async def settle(order: dict) -> dict:
    """Bring an order up to what Flow says of its payment, and return it.

    A paid order stays paid. Flow is believed only about its own payment of
    this order, for its full amount.
    """
    if order["status"] == "paid":
        return order
    payment = await flow.payment_status(order["flow_token"])
    if payment["commerceOrder"] != order["token"]:
        return order
    status = STATUSES[payment["status"]]
    # Flow writes the amount as text, "1000"
    if status == "paid" and int(float(payment["amount"])) != order["amount"]:
        return order
    changes = {"status": status}
    if status == "paid":
        changes["paid_at"] = clock.now()
    # Flow may tell of a payment twice at once: an order once paid is left so
    await db.orders.update_one(
        {"_id": order["_id"], "status": {"$ne": "paid"}}, {"$set": changes}
    )
    return order | changes


async def by_flow_token(flow_token: str) -> dict | None:
    return await db.orders.find_one({"flow_token": flow_token})
