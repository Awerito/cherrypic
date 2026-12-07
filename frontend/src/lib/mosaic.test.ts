import { describe, expect, it } from 'vitest'
import { placeFor, sharesOneRow } from './mosaic'

const LANDSCAPE = 3 / 2
const PORTRAIT = 2 / 3
/** picks the first of the places that fit equally well */
const first = () => 0
/** picks the last of them */
const last = (count: number) => count - 1

describe('the rows of a cover', () => {
  it('are two for four landscape photos', () => {
    expect(sharesOneRow([LANDSCAPE, LANDSCAPE, LANDSCAPE, LANDSCAPE])).toBe(
      false,
    )
  })

  it('are one for one or two photos, which cannot fill two', () => {
    expect(sharesOneRow([LANDSCAPE])).toBe(true)
    expect(sharesOneRow([LANDSCAPE, LANDSCAPE])).toBe(true)
  })

  it('are one for photos so narrow that the second row would be empty', () => {
    expect(sharesOneRow([PORTRAIT, PORTRAIT, PORTRAIT, PORTRAIT])).toBe(true)
    // three portraits and a landscape still fit in one, just
    expect(sharesOneRow([PORTRAIT, PORTRAIT, PORTRAIT, LANDSCAPE])).toBe(true)
    // two of each do not: the second row is needed
    expect(sharesOneRow([PORTRAIT, PORTRAIT, LANDSCAPE, LANDSCAPE])).toBe(false)
  })
})

describe('the place a photo comes into', () => {
  const places = [LANDSCAPE, PORTRAIT, LANDSCAPE, LANDSCAPE]

  it('is the one of its own shape', () => {
    expect(placeFor(places, PORTRAIT, first)).toBe(1)
    expect(placeFor(places, PORTRAIT, last)).toBe(1)
  })

  it('is any of those of its shape when there are several', () => {
    expect(placeFor(places, LANDSCAPE, first)).toBe(0)
    expect(placeFor(places, LANDSCAPE, last)).toBe(3)
  })

  it('is the closest shape when none is its own', () => {
    // a square is nearer a 3:2 place than a 1:3 one
    expect(placeFor([1 / 3, LANDSCAPE], 1, first)).toBe(1)
  })
})
