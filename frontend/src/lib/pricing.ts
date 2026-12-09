import type { Prices } from '@/types/order'

/** a purchase holds this many photos at least */
export const MINIMUM_PHOTOS = 4

/** in Chilean pesos: Flow takes no payment under this */
export const MINIMUM_AMOUNT = 350

/**
 * Tells what a number of photos costs, in whole Chilean pesos, counted as
 * the backend counts it: from discount_from photos on, the discount takes
 * off every one of them, and half a peso rounds up.
 */
export function total(prices: Prices, photos: number): number {
  const full = prices.price_per_photo * photos
  if (photos < prices.discount_from) return full
  return Math.floor((full * (100 - prices.discount_percent) + 50) / 100)
}

/** Writes an amount of Chilean pesos as Chile does: $3.060 */
export const pesos = (amount: number) => `$${amount.toLocaleString('es-CL')}`
