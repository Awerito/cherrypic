import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from './client'
import { uploadPhoto } from './photos'

const file = new File(['bytes'], 'a.jpg', { type: 'image/jpeg' })
const UPLOAD_URL = 'http://storage/photos/1/original'

/** what the backend and the storage answer when everything works */
const answers = {
  register: () => Response.json({ id: '1', upload_url: UPLOAD_URL }),
  send: () => new Response(null, { status: 200 }),
  process: () => Response.json({ id: '1', filename: 'a.jpg' }),
}
type Step = keyof typeof answers

/** which step of the upload a request belongs to */
function stepOf(url: string): Step {
  if (url === UPLOAD_URL) return 'send'
  return url.endsWith('/complete') ? 'process' : 'register'
}

/**
 * Replaces fetch. Each step answers what `failures` lists for it, one entry
 * per attempt, and works once the list runs out. Returns the steps asked for,
 * in order.
 */
function fakeFetch(failures: Partial<Record<Step, (() => Response)[]>>) {
  const asked: Step[] = []
  vi.stubGlobal('fetch', async (url: string) => {
    const step = stepOf(url)
    asked.push(step)
    const failure = failures[step]?.shift()
    return failure ? failure() : answers[step]()
  })
  return asked
}

const networkDown = () => {
  throw new TypeError('Failed to fetch')
}
const status = (code: number) => () => new Response(null, { status: code })

/** Runs an upload to its end, letting the waits between attempts fly by. */
async function upload() {
  const done = uploadPhoto('folder', file).then(
    (photo) => ({ photo }),
    (error: unknown) => ({ error }),
  )
  await vi.runAllTimersAsync()
  return done
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('an upload registers the photo, sends its file and asks to process it', async () => {
  const asked = fakeFetch({})

  const result = await upload()

  expect(result).toEqual({ photo: { id: '1', filename: 'a.jpg' } })
  expect(asked).toEqual(['register', 'send', 'process'])
})

test('a step that fails for the network is tried again, alone', async () => {
  const asked = fakeFetch({ send: [networkDown, networkDown] })

  const result = await upload()

  expect(result).toHaveProperty('photo')
  // the file is sent three times, and the photo registered only once
  expect(asked).toEqual(['register', 'send', 'send', 'send', 'process'])
})

test('a step that fails on the server is tried again', async () => {
  const asked = fakeFetch({ process: [status(502)] })

  const result = await upload()

  expect(result).toHaveProperty('photo')
  expect(asked).toEqual(['register', 'send', 'process', 'process'])
})

test('a step is given up after three attempts', async () => {
  const asked = fakeFetch({ send: [status(503), status(503), status(503)] })

  const result = await upload()

  expect(result).toEqual({ error: new ApiError(503) })
  expect(asked).toEqual(['register', 'send', 'send', 'send'])
})

test('a refusal is final: asking again would get the same answer', async () => {
  // what the backend answers to a file that is not an image
  const asked = fakeFetch({ process: [status(422)] })

  const result = await upload()

  expect(result).toEqual({ error: new ApiError(422) })
  expect(asked).toEqual(['register', 'send', 'process'])
})

test('each new attempt waits longer than the one before', async () => {
  const asked = fakeFetch({ register: [networkDown, networkDown] })
  uploadPhoto('folder', file).catch(() => {})

  await vi.advanceTimersByTimeAsync(0)
  expect(asked).toEqual(['register'])
  // one second before the second attempt
  await vi.advanceTimersByTimeAsync(999)
  expect(asked).toEqual(['register'])
  await vi.advanceTimersByTimeAsync(1)
  expect(asked).toEqual(['register', 'register'])
  // two more before the third
  await vi.advanceTimersByTimeAsync(1999)
  expect(asked).toEqual(['register', 'register'])
  await vi.advanceTimersByTimeAsync(1)
  expect(asked.slice(0, 3)).toEqual(['register', 'register', 'register'])
})
