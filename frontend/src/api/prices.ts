import type { Prices } from '@/types/order'
import { get, put } from './client'

/** What photos cost, as the whole site charges them. */
export const getPrices = () => get<Prices>('/prices')

/** Changes what photos cost. Rejects with 422 for prices Flow cannot charge. */
export const setPrices = (prices: Prices) => put<Prices>('/prices', prices)
