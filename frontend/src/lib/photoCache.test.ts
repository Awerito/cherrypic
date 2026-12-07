import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { clearPhotoCache, startPhotoCache } from './photoCache'

const DAY = 24 * 60 * 60 * 1000
const NOW = new Date('2026-06-15T12:00:00Z').getTime()

/** what the fake browser was asked to do, in order */
let done: string[]
/** what the fake browser keeps in localStorage */
let stored: Map<string, string>

/** Stands in for the parts of a browser the photo cache touches. */
function fakeBrowser({ serviceWorker = true } = {}) {
  done = []
  stored = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  })
  vi.stubGlobal('caches', {
    delete: async (name: string) => done.push(`delete cache ${name}`),
  })
  vi.stubGlobal(
    'navigator',
    serviceWorker
      ? {
          serviceWorker: {
            register: (script: string) => done.push(`register ${script}`),
          },
        }
      : {},
  )
}

const lastUse = () => Number(stored.get('photoCacheLastUse'))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('the first visit starts the service worker and notes the moment', async () => {
  fakeBrowser()

  await startPhotoCache()

  expect(done).toEqual(['register /sw.js'])
  expect(lastUse()).toBe(NOW)
})

test('a visit within seven days keeps the photos on disk', async () => {
  fakeBrowser()
  stored.set('photoCacheLastUse', String(NOW - 6 * DAY))

  await startPhotoCache()

  expect(done).toEqual(['register /sw.js'])
  expect(lastUse()).toBe(NOW)
})

test('a visit after more than seven days drops the photos first', async () => {
  fakeBrowser()
  stored.set('photoCacheLastUse', String(NOW - 8 * DAY))

  await startPhotoCache()

  // dropped before the service worker can serve any of them
  expect(done).toEqual(['delete cache photos', 'register /sw.js'])
  expect(lastUse()).toBe(NOW)
})

test('exactly seven days is still within the limit', async () => {
  fakeBrowser()
  stored.set('photoCacheLastUse', String(NOW - 7 * DAY))

  await startPhotoCache()

  expect(done).toEqual(['register /sw.js'])
})

test('a browser without service workers is left alone', async () => {
  // what a page served over plain HTTP gets
  fakeBrowser({ serviceWorker: false })

  await startPhotoCache()

  expect(done).toEqual([])
  expect(stored.size).toBe(0)
})

test('clearing the cache deletes the photos kept on disk', async () => {
  fakeBrowser()

  await clearPhotoCache()

  expect(done).toEqual(['delete cache photos'])
})
