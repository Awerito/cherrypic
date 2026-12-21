import { describe, expect, it } from 'vitest'
import { coming } from './coming'

/** a moment of December 2026, local time */
const on = (day: number, hour = 12) => new Date(2026, 11, day, hour)

describe('the announcement of an event on the 12th', () => {
  const EVENT = '2026-12-12'

  it('counts the days while the event is ahead', () => {
    expect(coming(EVENT, on(7))).toEqual({
      label: 'soon',
      when: 'in_days',
      days: 5,
    })
    expect(coming(EVENT, on(11))).toMatchObject({
      label: 'soon',
      when: 'tomorrow',
    })
  })

  it('counts whole days, whatever the time of day', () => {
    // a minute before midnight is still the day before
    expect(coming(EVENT, on(11, 23)).when).toBe('tomorrow')
    expect(coming(EVENT, new Date(2026, 11, 11, 23, 59)).when).toBe('tomorrow')
    expect(coming(EVENT, new Date(2026, 11, 12, 0, 1)).label).toBe('today')
  })

  it('says the photos are being taken on the day itself', () => {
    expect(coming(EVENT, on(12))).toMatchObject({
      label: 'today',
      when: 'now',
    })
  })

  it('says the photos are on the way once the day is over', () => {
    expect(coming(EVENT, on(13))).toMatchObject({
      label: 'photos_soon',
      when: 'on_the_way',
    })
    expect(coming(EVENT, on(30)).label).toBe('photos_soon')
  })
})

describe('the announcement of an event with no day', () => {
  it('says it is coming, and no more', () => {
    expect(coming(null, on(7))).toMatchObject({ label: 'soon', when: null })
  })
})
