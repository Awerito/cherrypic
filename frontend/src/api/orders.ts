import type { Order, OrderStarted } from '@/types/order'
import { get, post } from './client'

/**
 * Opens the purchase of photos of a monetized link. key is drawn once per
 * purchase: asking again with it hands back the purchase opened first.
 */
export const createOrder = (
  token: string,
  body: { photo_ids: string[]; email: string; key: string },
) => post<OrderStarted>(`/s/${token}/orders`, body)

/** Loads a purchase as it stands. Rejects with 404 for one never made. */
export const getOrder = (token: string) => get<Order>(`/orders/${token}`)
