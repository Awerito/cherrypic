import { describe, expect, it } from 'vitest'
import type { Share } from '@/types/share'
import {
  draftOf,
  newDraft,
  publishedAs,
  toBody,
  withCoverToggled,
  withOnHome,
  withOnTop,
  withPhotoToggled,
} from './linkDraft'

/** the photos of the folder, as the folder lists them */
const ORDER = ['a', 'b', 'c', 'd']
const NOW = Date.parse('2026-12-07T12:00:00Z')
const HOUR = 60 * 60 * 1000

const share: Share = {
  id: 'share',
  token: 'token',
  expires_at: '2027-01-06T00:00:00Z',
  photo_ids: ['a', 'b'],
  photo_count: 2,
  cover_ids: ['b'],
  monetized: true,
  title: 'Final sub 15',
  event_date: '2026-12-12',
  place: 'Gimnasio Municipal',
  on_home: true,
  on_top: true,
  created_at: '2026-12-01T00:00:00Z',
}

describe('a new link', () => {
  it('starts plain, with the photos it was made for', () => {
    expect(toBody(newDraft(['a', 'c']), null, NOW)).toEqual({
      expires_at: null,
      photo_ids: ['a', 'c'],
      cover_ids: [],
      monetized: false,
      title: '',
      event_date: null,
      place: '',
      on_home: false,
      on_top: false,
      ends_announcement: false,
    })
  })

  it('ends as long after it is confirmed as its lifetime says', () => {
    const draft = { ...newDraft(['a']), lifetime: HOUR }

    expect(toBody(draft, null, NOW).expires_at).toBe('2026-12-07T13:00:00.000Z')
  })
})

describe('a link that exists', () => {
  it('is sent back exactly as it is when nothing is changed', () => {
    const body = toBody(draftOf(share), share.expires_at, NOW)

    expect(body).toEqual({
      expires_at: share.expires_at,
      photo_ids: share.photo_ids,
      cover_ids: share.cover_ids,
      monetized: true,
      title: 'Final sub 15',
      event_date: '2026-12-12',
      place: 'Gimnasio Municipal',
      on_home: true,
      on_top: true,
      ends_announcement: false,
    })
  })

  it('gets a new end, counted from now, when given a lifetime', () => {
    const lasting = { ...draftOf(share), lifetime: HOUR }
    const forever = { ...draftOf(share), lifetime: null }

    expect(toBody(lasting, share.expires_at, NOW).expires_at).toBe(
      '2026-12-07T13:00:00.000Z',
    )
    expect(toBody(forever, share.expires_at, NOW).expires_at).toBeNull()
  })
})

describe('the photos of a link', () => {
  it('stay in the order of the folder as they come and go', () => {
    const draft = withPhotoToggled(newDraft(['d', 'a']), 'c', ORDER)

    expect(draft.photoIds).toEqual(['a', 'c', 'd'])
    expect(withPhotoToggled(draft, 'a', ORDER).photoIds).toEqual(['c', 'd'])
  })

  it('leave the cover when they leave the link', () => {
    const starred = withCoverToggled(newDraft(['a', 'b']), 'b', ORDER)

    expect(withPhotoToggled(starred, 'b', ORDER).coverIds).toEqual([])
    // taking another photo out leaves the cover alone
    expect(withPhotoToggled(starred, 'a', ORDER).coverIds).toEqual(['b'])
  })

  it('go on the cover and come off it, in the order of the folder', () => {
    const one = withCoverToggled(newDraft(ORDER), 'c', ORDER)
    const two = withCoverToggled(one, 'a', ORDER)

    expect(two.coverIds).toEqual(['a', 'c'])
    expect(withCoverToggled(two, 'c', ORDER).coverIds).toEqual(['a'])
  })
})

describe('the home page', () => {
  it('has on top only a link that is on it', () => {
    const onTop = withOnTop(newDraft(['a']), true)

    expect([onTop.onHome, onTop.onTop]).toEqual([true, true])
    // off the top, it stays on the home page
    expect(withOnTop(onTop, false).onHome).toBe(true)
    // off the home page, it is off the top as well
    const off = withOnHome(onTop, false)
    expect([off.onHome, off.onTop]).toEqual([false, false])
  })
})

describe('publishing a link as the announced event', () => {
  const tournament = {
    name: 'Torneo de tenis de mesa',
    event_date: '2026-12-12',
    place: 'Gimnasio Municipal',
  }

  it('gives it the name, day and place of the event, on top', () => {
    const body = toBody(publishedAs(newDraft(['a']), tournament), null, NOW)

    expect(body).toMatchObject({
      title: 'Torneo de tenis de mesa',
      event_date: '2026-12-12',
      place: 'Gimnasio Municipal',
      on_home: true,
      on_top: true,
      ends_announcement: true,
    })
  })

  it('takes an event announced with no day and no place', () => {
    const bare = { name: 'Corrida', event_date: null, place: '' }

    const body = toBody(publishedAs(newDraft(['a']), bare), null, NOW)

    expect([body.event_date, body.place]).toEqual([null, ''])
  })

  it('leaves the announcement up when the link goes off the home page again', () => {
    const published = publishedAs(newDraft(['a']), tournament)

    const body = toBody(withOnHome(published, false), null, NOW)

    expect(body.ends_announcement).toBe(false)
  })
})
