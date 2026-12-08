# a purchase holds this many photos at least
MINIMUM_PHOTOS = 4
# Flow takes no payment under this, in Chilean pesos
MINIMUM_AMOUNT = 350


def total(prices: dict, photos: int) -> int:
    """Tell what a number of photos costs, in whole Chilean pesos.

    From discount_from photos on, the discount takes off every one of them.
    Half a peso rounds up.
    """
    full = prices["price_per_photo"] * photos
    if photos < prices["discount_from"]:
        return full
    # in hundredths of a peso first, so the percentage loses nothing
    return (full * (100 - prices["discount_percent"]) + 50) // 100
