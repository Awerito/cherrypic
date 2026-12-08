import { describe, expect, it } from 'vitest'
import { rangeToToggle } from './selection'

const IDS = ['a', 'b', 'c', 'd', 'e']

describe('a shift-click', () => {
  it('ticks every photo from the one ticked before to the one clicked', () => {
    expect(rangeToToggle(IDS, new Set(['b']), 1, 3)).toEqual(['c', 'd'])
  })

  it('works backwards as well', () => {
    expect(rangeToToggle(IDS, new Set(['d']), 3, 1)).toEqual(['b', 'c'])
  })

  it('unticks the range when the clicked photo was ticked', () => {
    expect(rangeToToggle(IDS, new Set(['a', 'b', 'c', 'd']), 0, 2)).toEqual([
      'a',
      'b',
      'c',
    ])
  })

  it('leaves alone the photos already as the range ends', () => {
    expect(rangeToToggle(IDS, new Set(['a', 'c']), 0, 4)).toEqual([
      'b',
      'd',
      'e',
    ])
  })
})
