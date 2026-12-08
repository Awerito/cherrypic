from fastapi import APIRouter, Depends

from app.core.security import require_admin
from app.schemas.prices import Prices
from app.services import prices

router = APIRouter(prefix="/prices", dependencies=[Depends(require_admin)])


@router.get("")
async def get_prices() -> Prices:
    """Return what photos cost."""
    return prices.to_out(await prices.get())


@router.put("")
async def set_prices(body: Prices) -> Prices:
    """Set what photos cost. 422 for prices that let a purchase come under
    what Flow takes."""
    return prices.to_out(await prices.set(body))
