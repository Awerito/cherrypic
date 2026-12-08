import hashlib
import hmac

import httpx

from app.core import config

# what payment/getStatus says of a payment
PENDING, PAID, REJECTED, CANCELLED = 1, 2, 3, 4
# seconds a payment can be paid after it is opened: Flow refuses it after.
# Within the day Garage keeps an unpaid ZIP
PAY_WITHIN = 3600


def sign(params: dict) -> str:
    """Sign a request to Flow: HMAC-SHA256, keyed with the secret key, of every
    parameter sorted by name and joined as name and value with nothing between.
    """
    joined = "".join(f"{name}{value}" for name, value in sorted(params.items()))
    return hmac.new(
        config.FLOW_SECRET_KEY.encode(), joined.encode(), hashlib.sha256
    ).hexdigest()


def _signed(params: dict) -> dict:
    params = {"apiKey": config.FLOW_API_KEY, **params}
    return params | {"s": sign(params)}


async def create_payment(
    order_id: str,
    subject: str,
    amount: int,
    email: str,
    url_confirmation: str,
    url_return: str,
) -> tuple[str, str]:
    """Open a payment at Flow for an amount in Chilean pesos.

    Returns its token and the address the payer is sent to, to pay.
    Raises httpx.HTTPStatusError when Flow refuses it.
    """
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{config.FLOW_API_URL}/payment/create",
            data=_signed(
                {
                    "commerceOrder": order_id,
                    "subject": subject,
                    "currency": "CLP",
                    "amount": amount,
                    "email": email,
                    "urlConfirmation": url_confirmation,
                    "urlReturn": url_return,
                    "timeout": PAY_WITHIN,
                }
            ),
        )
    response.raise_for_status()
    created = response.json()
    return created["token"], f"{created['url']}?token={created['token']}"


async def payment_status(token: str) -> dict:
    """Ask Flow how a payment stands, by the token it gave when it was opened.

    Raises httpx.HTTPStatusError when Flow refuses the question.
    """
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{config.FLOW_API_URL}/payment/getStatus",
            params=_signed({"token": token}),
        )
    response.raise_for_status()
    return response.json()
