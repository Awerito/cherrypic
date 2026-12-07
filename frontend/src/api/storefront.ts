import type { Storefront } from '@/types/storefront'
import { get } from './client'

/** What the public home page shows. */
export const getStorefront = () => get<Storefront>('/storefront')
