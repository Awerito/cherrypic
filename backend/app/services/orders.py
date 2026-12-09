import asyncio
import secrets
import tempfile
from datetime import timedelta

from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from app.core import clock, config, versions
from app.core.database import db
from app.schemas.orders import OrderOut, PurchaseOut
from app.services import flow, mail, photos, pricing, prices, storage, zipper

# what an order becomes for each status Flow tells of its payment
STATUSES = {
    flow.PENDING: "pending",
    flow.PAID: "paid",
    flow.REJECTED: "rejected",
    flow.CANCELLED: "cancelled",
}
# seconds a download address handed to a buyer stays valid: the page of the
# order hands a fresh one each time it is opened
DOWNLOAD_URL_TTL = 3600

# the ZIPs being made, held here so the event loop does not drop them midway
making: set[asyncio.Task] = set()


def download_url(order: dict) -> str | None:
    """Where the ZIP of a purchase downloads from, once paid and kept."""
    if not order["kept"]:
        return None
    return storage.download_url(
        storage.bought_zip_key(order["token"]),
        f"{order['title']}.zip",
        DOWNLOAD_URL_TTL,
    )


def to_out(order: dict) -> OrderOut:
    return OrderOut(
        status=order["status"],
        title=order["title"],
        amount=order["amount"],
        photo_count=len(order["photo_ids"]),
        download_url=download_url(order),
    )


def to_purchase(order: dict) -> PurchaseOut:
    return PurchaseOut(
        token=order["token"],
        status=order["status"],
        title=order["title"],
        photo_count=len(order["photo_ids"]),
        amount=order["amount"],
        email=order["email"],
        created_at=order["created_at"],
        paid_at=order["paid_at"],
        download_url=download_url(order),
    )


async def every() -> list[dict]:
    """Every order, the newest first."""
    # ponytail: a local test order opened before orders kept their title has
    # none, and is left out; drop the filter once no such order is around
    return await (
        db.orders.find({"title": {"$exists": True}}).sort("created_at", -1).to_list()
    )


async def get(token: str) -> dict | None:
    return await db.orders.find_one({"token": token})


async def by_flow_token(flow_token: str) -> dict | None:
    return await db.orders.find_one({"flow_token": flow_token})


async def create(
    share_id: ObjectId,
    folder_id: ObjectId,
    title: str,
    photo_ids: list[ObjectId],
    email: str,
    key: str,
) -> dict:
    """Open a payment at Flow for some photos, keep the order it pays, and
    start making the ZIP of the photos while the buyer pays.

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
        "folder_id": folder_id,
        # what the purchase is of, and the name of its ZIP
        "title": title,
        "photo_ids": photo_ids,
        "email": email,
        "amount": amount,
        "status": "pending",
        "flow_token": flow_token,
        # where the buyer pays: handed again when the purchase is asked again
        "pay_url": pay_url,
        # the ZIP of the photos is made, in pending/; and, once paid, kept
        # apart in orders/, where nothing deletes it
        "zip_ready": False,
        "kept": False,
        "created_at": clock.now(),
        "paid_at": None,
    }
    try:
        await db.orders.insert_one(order)
    except DuplicateKeyError:
        # the same purchase asked twice at once: the first one kept is the
        # order. The payment opened here is never shown, and is never paid
        return await db.orders.find_one({"key": key})
    _start(make_zip(order))
    return order


def _start(job):
    task = asyncio.create_task(job)
    making.add(task)
    task.add_done_callback(making.discard)


def _upload_zip(found: list[dict], order_token: str):
    # on disk, not in memory: a ZIP of originals runs to hundreds of MB
    with tempfile.TemporaryFile() as file:
        zipper.write_zip(found, file)
        file.seek(0)
        storage.put(storage.pending_zip_key(order_token), file, "application/zip")


async def make_zip(order: dict):
    """Make the ZIP of the photos of an order, and keep it if it is paid."""
    found = await photos.find_ready(order["folder_id"], order["photo_ids"])
    await asyncio.to_thread(_upload_zip, found, order["token"])
    await db.orders.update_one({"_id": order["_id"]}, {"$set": {"zip_ready": True}})
    await keep(await db.orders.find_one({"_id": order["_id"]}))


async def keep(order: dict):
    """Set the ZIP of a paid order apart for good, once it is made, and tell
    the buyer their photos are ready.

    It waits for both, the payment and the ZIP, whichever comes last. Copying
    twice, as when both come at once, leaves the same ZIP; the buyer is told
    once, by whichever marks the order kept.
    """
    if order["status"] != "paid" or not order["zip_ready"] or order["kept"]:
        return
    await asyncio.to_thread(
        storage.copy,
        storage.pending_zip_key(order["token"]),
        storage.bought_zip_key(order["token"]),
    )
    marked = await db.orders.update_one({"_id": order["_id"]}, {"$set": {"kept": True}})
    # Mongo counts a document modified only by the update that changed it:
    # of two at once, one finds kept already true
    if marked.modified_count:
        # apart from what kept the order: an email that fails to go does not
        # fail the payment. asyncio logs its error
        _start(asyncio.to_thread(mail.send, *ready_email(order)))


def ready_email(order: dict) -> tuple[str, str, str]:
    """To whom, subject and body of the email that hands a buyer their photos."""
    photos = len(order["photo_ids"])
    # written as in Chile: $1.800
    amount = f"{order['amount']:,}".replace(",", ".")
    return (
        order["email"],
        f"Your photos of {order['title']} are ready",
        f"Thank you for your purchase: {photos} photos of {order['title']}, "
        f"${amount} CLP.\n\n"
        "Download them here, whenever you want:\n"
        f"{config.APP_ORIGIN}/orders/{order['token']}\n\n"
        "Keep this email: that page is your link to them, for good.\n\n"
        "cherrypic\n",
    )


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
    settled = await db.orders.find_one({"_id": order["_id"]})
    await keep(settled)
    return settled


async def resume():
    """Finish what a restart of the backend cut short: ZIPs half made, of
    orders paid or still payable, and paid ZIPs not yet kept apart.
    """
    payable_since = clock.now() - timedelta(seconds=flow.PAY_WITHIN)
    unmade = db.orders.find(
        {
            "zip_ready": False,
            "$or": [
                {"status": "paid"},
                {"status": "pending", "created_at": {"$gt": payable_since}},
            ],
        }
    )
    for order in await unmade.to_list():
        _start(make_zip(order))
    unkept = db.orders.find({"status": "paid", "zip_ready": True, "kept": False})
    for order in await unkept.to_list():
        await keep(order)
