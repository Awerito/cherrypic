import fs from 'node:fs'
import { EXTRA, expect, PHOTOS, SUMMER, test } from './fixtures'

test('the admin logs in, uploads a folder and finds its photos inside', async ({
  page,
}) => {
  await page.goto('/admin')
  // no session yet: the app sends whoever comes to the login page
  await expect(page).toHaveURL('/login')
  await page.getByLabel('Admin password').fill(process.env.ADMIN_PASSWORD!)
  await page.getByRole('button', { name: 'Log in' }).click()

  await expect(page).toHaveURL('/admin')
  await expect(page.getByText('No folders yet')).toBeVisible()

  // what dropping the directory on the page does
  await page.locator('input[type=file]').setInputFiles(SUMMER)

  // the card is named after the directory, and once the upload is over its
  // count reads "3 photos" and nothing else
  const card = page.getByRole('link', { name: /summer/ })
  await expect(card.getByText('3 photos', { exact: true })).toBeVisible()

  await card.click()
  await expect(page.getByRole('textbox', { name: 'Folder name' })).toHaveValue(
    'summer',
  )
  for (const name of PHOTOS) {
    const photo = page.getByRole('img', { name })
    await expect(photo).toBeVisible()
    // the thumbnail really arrived from the storage, not just its frame
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0)
  }
})

test('a wrong password is told and lets nobody in', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Admin password').fill('not-the-password')
  await page.getByRole('button', { name: 'Log in' }).click()

  await expect(page.getByRole('alert')).toHaveText('Wrong password')
  await expect(page).toHaveURL('/login')
})

test('logging out sends the admin back to the login page', async ({
  admin,
}) => {
  await admin.goto('/admin')
  // seldom needed: it waits under the gear
  await expect(admin.getByRole('menuitem', { name: 'Log out' })).toBeHidden()
  await admin.getByRole('button', { name: 'More' }).click()
  await admin.getByRole('menuitem', { name: 'Log out' }).click()

  await expect(admin).toHaveURL('/login')
  await admin.goto('/admin')
  await expect(admin).toHaveURL('/login')
})

test('the admin opens the home page in a tab of its own', async ({ admin }) => {
  await admin.goto('/admin')

  const opened = admin.waitForEvent('popup')
  await admin.getByRole('link', { name: 'Home page' }).click()

  await expect(await opened).toHaveURL('/')
})

test('photos chosen with "Add photos" join the folder', async ({
  admin,
  summer,
}) => {
  await admin.goto(summer.path)

  await admin.locator('input[type=file]').setInputFiles(EXTRA)

  await expect(admin.getByRole('img', { name: 'd.jpg' })).toBeVisible()
  await expect(admin.getByText('0 of 4 selected')).toBeVisible()
})

test('photos dropped anywhere on the folder page join the folder', async ({
  admin,
  summer,
}) => {
  await admin.goto(summer.path)
  await expect(admin.getByRole('img', { name: 'a.jpg' })).toBeVisible()
  // what the browser hands the page when files are dragged over it
  const dragged = await admin.evaluateHandle(
    (bytes) => {
      const transfer = new DataTransfer()
      transfer.items.add(
        new File([new Uint8Array(bytes)], 'd.jpg', { type: 'image/jpeg' }),
      )
      return transfer
    },
    [...fs.readFileSync(EXTRA)],
  )
  const page = admin.locator('main > div')

  await page.dispatchEvent('dragover', { dataTransfer: dragged })
  await expect(admin.getByText('Drop to add to summer')).toBeVisible()

  await page.dispatchEvent('drop', { dataTransfer: dragged })
  await expect(admin.getByText('Drop to add to summer')).toBeHidden()
  await expect(admin.getByRole('img', { name: 'd.jpg' })).toBeVisible()
})
