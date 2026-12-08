from typing import Annotated

import httpx
from fastapi import APIRouter, Form, HTTPException, Response
from fastapi.responses import RedirectResponse

from app.core import config
from app.schemas.orders import OrderOut
from app.services import orders

# reachable by anyone: an order is known by its token, and Flow by nothing
router = APIRouter()


async def _order(token: str) -> dict:
    order = await orders.get(token)
    if not order:
        raise HTTPException(404)
    return order


@router.get("/orders/{token}")
async def get_order(token: str, response: Response) -> OrderOut:
    """Return a purchase as it stands."""
    # never reused by the browser: the page follows the payment as it moves
    response.headers["Cache-Control"] = "no-store"
    return orders.to_out(await _order(token))


@router.api_route("/orders/{token}/return", methods=["GET", "POST"])
async def come_back(token: str) -> RedirectResponse:
    """Bring the buyer back from Flow to the page of their purchase.

    The payment is checked with Flow on the way: where Flow cannot reach the
    backend, as on a computer at home, this is how the order learns it.
    """
    order = await _order(token)
    try:
        await orders.settle(order)
    except httpx.HTTPError:
        # the page shows the order as it stands, and Flow tells the rest
        pass
    return RedirectResponse(f"{config.APP_ORIGIN}/orders/{token}", status_code=303)


@router.post("/flow/confirmation")
async def flow_confirmation(token: Annotated[str, Form()]):
    """Take Flow's word that a payment moved, and check it with Flow.

    Flow sends only the token of its payment: what happened is asked back.
    """
    order = await orders.by_flow_token(token)
    if not order:
        raise HTTPException(404)
    await orders.settle(order)
