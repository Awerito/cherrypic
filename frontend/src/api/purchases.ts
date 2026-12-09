import type { Purchase } from '@/types/order'
import { get } from './client'

/** Every purchase, paid or not, the newest first. */
export const listPurchases = () => get<Purchase[]>('/purchases')
