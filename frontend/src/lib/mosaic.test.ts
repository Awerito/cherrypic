import { describe, expect, it } from 'vitest'
import { firstRowCount, placeFor, sharesOneRow } from './mosaic'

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

describe('the first of two rows of a cover', () => {
  it('takes half of four photos of one shape', () => {
    expect(firstRowCount([LANDSCAPE, LANDSCAPE, LANDSCAPE, LANDSCAPE])).toBe(2)
  })

  it('never leaves the last photo alone to fill the second row', () => {
    // three would fit in the first row, which would stretch the fourth
    expect(firstRowCount([4 / 3, 4 / 3, 0.88, 3 / 2])).toBe(2)
  })

  it('takes the photos that best match the width of the rest', () => {
    expect(firstRowCount([PORTRAIT, PORTRAIT, LANDSCAPE, LANDSCAPE])).toBe(3)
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
