import fs from 'node:fs'
import path from 'node:path'
import { test as base, type BrowserContext, type Page } from '@playwright/test'

/** a directory with the three photos of PHOTOS */
export const SUMMER = path.join(import.meta.dirname, '../fixtures/summer')
export const PHOTOS = ['a.jpg', 'b.jpg', 'c.jpg']
/** one more photo, to add to a folder that already exists */
export const EXTRA = path.join(import.meta.dirname, '../fixtures/extra/d.jpg')
/** a photo of 2000 x 1500, larger than any version made of it */
export const LARGE = path.join(
  import.meta.dirname,
  '../fixtures/large/wide.jpg',
)

const PASSWORD = process.env.ADMIN_PASSWORD!
// what photos cost until the admin changes it
export const PRICES = {
  price_per_photo: 100,
  discount_from: 20,
  discount_percent: 10,
}

export interface Folder {
  id: string
  /** address of its page in the admin */
  path: string
  /** id of each of its photos, by filename */
  photoIds: Record<string, string>
}

interface Fixtures {
  /** runs before every test: no folders and no announced event, whatever earlier tests left */
  emptyApp: void
  /** a page whose browser holds an admin session */
  admin: Page
  /** a folder named "summer" holding the three photos of PHOTOS */
  summer: Folder
  /** a page in a browser of its own, with no session: anyone on the internet */
  visitor: Page
}

interface Options {
  /** what `Math.random` gives every time in the pages of a test. Without it, draws from a fixed seed */
  draw: number | undefined
}

/**
 * Makes chance the same on every run: in every page of the context,
 * `Math.random` draws from a fixed seed, or gives `draw` every time when a
 * test has to know what is drawn. Every context of the suite gets it, and
 * nothing else in the suite touches `Math.random`.
 */
export const seedChance = (context: BrowserContext, draw?: number) =>
  context.addInitScript((draw) => {
    // mulberry32, from seed 1
    let state = 1
    Math.random = () => {
      if (draw !== undefined) return draw
      state = (state + 0x6d2b79f5) | 0
      let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
    }
  }, draw)

export const test = base.extend<Fixtures & Options>({
  draw: [undefined, { option: true }],

  // the context of `page`, and so of `admin`
  context: async ({ context, draw }, use) => {
    await seedChance(context, draw)
    await use(context)
  },

  // the app of compose.yaml this worker has to itself: app N on port 5173+N
  baseURL: async ({}, use, testInfo) => {
    await use(`http://localhost:${5174 + testInfo.parallelIndex}`)
  },

  emptyApp: [
    async ({ request }, use) => {
      await request.post('/api/login', { data: { password: PASSWORD } })
      const folders = await (await request.get('/api/folders')).json()
      for (const { id } of folders) await request.delete(`/api/folders/${id}`)
      // answers 404 when no event is announced, which is as good
      await request.delete('/api/announcement')
      await request.put('/api/prices', { data: PRICES })
      await use()
    },
    { auto: true },
  ],

  admin: async ({ page }, use) => {
    // through the API: the login form has a test of its own
    await page.request.post('/api/login', { data: { password: PASSWORD } })
    await use(page)
  },

  summer: async ({ admin }, use) => {
    const created = await admin.request.post('/api/folders', {
      data: { name: 'summer' },
    })
    const { id } = await created.json()
    const folder: Folder = { id, path: `/admin/folders/${id}`, photoIds: {} }
    for (const filename of PHOTOS) {
      await storePhoto(admin, folder, path.join(SUMMER, filename))
    }
    await use(folder)
  },

  visitor: async ({ browser, baseURL, serviceWorkers, locale, draw }, use) => {
    const context = await browser.newContext({
      baseURL,
      serviceWorkers,
      locale,
    })
    await seedChance(context, draw)
    await use(await context.newPage())
    await context.close()
  },
})

export { expect } from '@playwright/test'

/**
 * Stores the image file at `file` in a folder, through the API and as the
 * browser does it: register it, send the file to the storage, ask to process
 * it. Notes its id in the folder under its filename.
 */
export async function storePhoto(admin: Page, folder: Folder, file: string) {
  const api = admin.request
  const filename = path.basename(file)
  const registered = await api.post(`/api/folders/${folder.id}/photos`, {
    data: { filename, content_type: 'image/jpeg' },
  })
  const photo = await registered.json()
  await api.put(photo.upload_url, {
    data: fs.readFileSync(file),
    headers: { 'content-type': 'image/jpeg' },
  })
  await api.post(`/api/photos/${photo.id}/complete`)
  folder.photoIds[filename] = photo.id
}

/**
 * Creates a link to every photo a folder holds, through the API, and returns
 * its public path. `options` is what else the link is asked to be, as the
 * API takes it: `monetized`, `on_home`, `cover_ids` and so on.
 */
export async function shareLink(
  admin: Page,
  folder: Folder,
  options: Record<string, unknown> = {},
): Promise<string> {
  const created = await admin.request.post(`/api/folders/${folder.id}/shares`, {
    data: options,
  })
  return `/s/${(await created.json()).token}`
}
