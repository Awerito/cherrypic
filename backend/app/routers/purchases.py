from fastapi import APIRouter, Depends

from app.core.security import require_admin
from app.schemas.orders import PurchaseOut
from app.services import orders

router = APIRouter(prefix="/purchases", dependencies=[Depends(require_admin)])


@router.get("")
async def list_purchases() -> list[PurchaseOut]:
    """Every purchase, paid or not, the newest first."""
    return [orders.to_purchase(order) for order in await orders.every()]
