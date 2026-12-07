import fs from 'node:fs'
import path from 'node:path'
import { test as base, type Page } from '@playwright/test'

/** a directory with the three photos of PHOTOS */
export const SUMMER = path.join(import.meta.dirname, '../fixtures/summer')
export const PHOTOS = ['a.jpg', 'b.jpg', 'c.jpg']
/** one more photo, to add to a folder that already exists */
export const EXTRA = path.join(import.meta.dirname, '../fixtures/extra/d.jpg')

const PASSWORD = process.env.ADMIN_PASSWORD!

export interface Folder {
  id: string
  /** address of its page in the admin */
  path: string
  /** id of each of its photos, by filename */
  photoIds: Record<string, string>
}

interface Fixtures {
  /** runs before every test: no folders, whatever earlier tests left */
  emptyApp: void
  /** a page whose browser holds an admin session */
  admin: Page
  /** a folder named "summer" holding the three photos of PHOTOS */
  summer: Folder
  /** a page in a browser of its own, with no session: anyone on the internet */
  visitor: Page
}

export const test = base.extend<Fixtures>({
  emptyApp: [
    async ({ request }, use) => {
      await request.post('/api/login', { data: { password: PASSWORD } })
      const folders = await (await request.get('/api/folders')).json()
      for (const { id } of folders) await request.delete(`/api/folders/${id}`)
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
    // through the API, as the browser does it: register, send the file to
    // the storage, ask to process it
    const api = admin.request
    const created = await api.post('/api/folders', {
      data: { name: 'summer' },
    })
    const { id } = await created.json()
    const photoIds: Record<string, string> = {}
    for (const filename of PHOTOS) {
      const registered = await api.post(`/api/folders/${id}/photos`, {
        data: { filename, content_type: 'image/jpeg' },
      })
      const photo = await registered.json()
      await api.put(photo.upload_url, {
        data: fs.readFileSync(path.join(SUMMER, filename)),
        headers: { 'content-type': 'image/jpeg' },
      })
      await api.post(`/api/photos/${photo.id}/complete`)
      photoIds[filename] = photo.id
    }
    await use({ id, path: `/admin/folders/${id}`, photoIds })
  },

  visitor: async ({ browser, baseURL }, use) => {
    const context = await browser.newContext({ baseURL })
    await use(await context.newPage())
    await context.close()
  },
})

export { expect } from '@playwright/test'

/** Creates a link to a folder through the API and returns its public path. */
export async function shareLink(
  admin: Page,
  folder: Folder,
  photos?: string[],
): Promise<string> {
  const created = await admin.request.post(`/api/folders/${folder.id}/shares`, {
    data: photos
      ? { photo_ids: photos.map((name) => folder.photoIds[name]) }
      : {},
  })
  return `/s/${(await created.json()).token}`
}
