import { describe, expect, it } from 'vitest'
import { pesos, total } from './pricing'

const PRICES = { price_per_photo: 100, discount_from: 20, discount_percent: 10 }

describe('what photos cost', () => {
  it('is the price of each below the discount', () => {
    expect(total(PRICES, 4)).toBe(400)
    expect(total(PRICES, 19)).toBe(1900)
  })

  it('takes the discount off every photo from the threshold on', () => {
    expect(total(PRICES, 20)).toBe(1800)
    expect(total(PRICES, 34)).toBe(3060)
  })

  it('rounds half a peso up, as the backend does', () => {
    // 7 photos at 99 less 10% are 623.7
    const prices = {
      price_per_photo: 99,
      discount_from: 4,
      discount_percent: 10,
    }
    expect(total(prices, 7)).toBe(624)
  })

  it('is written as Chile writes pesos', () => {
    expect(pesos(3060)).toBe('$3.060')
  })
})
