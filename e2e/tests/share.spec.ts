import { expect, PHOTOS, shareLink, test } from './fixtures'

/** The public path, "/s/<token>", shown on the newest link of the panel. */
async function newestLink(admin: import('@playwright/test').Page) {
  const shown = await admin.getByTitle('Copy the full link').first().innerText()
  return shown.match(/\/s\/\S+/)![0]
}

test('a link made with nothing ticked shows every photo to a visitor', async ({
  admin,
  summer,
  visitor,
}) => {
  await admin.goto(summer.path)
  await expect(
    admin.getByText('Nobody else can see this folder yet'),
  ).toBeVisible()

  await admin
    .getByRole('button', { name: 'Create link to all 3 photos' })
    .click()
  await admin.getByRole('button', { name: 'Create link', exact: true }).click()

  await expect(admin.getByText('3 photos · never expires')).toBeVisible()
  await visitor.goto(await newestLink(admin))
  await expect(visitor.getByRole('heading', { name: 'summer' })).toBeVisible()
  await expect(visitor.getByText('3 photos')).toBeVisible()
  for (const name of PHOTOS) {
    await expect(visitor.getByRole('img', { name })).toBeVisible()
  }
})

test('"Copy link" puts the full address on the clipboard', async ({
  admin,
  summer,
  context,
  baseURL,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const link = await shareLink(admin, summer)
  await admin.goto(summer.path)

  await admin.getByRole('button', { name: 'Copy link' }).click()

  await expect(admin.getByRole('button', { name: 'Copied' })).toBeVisible()
  const copied = await admin.evaluate(() => navigator.clipboard.readText())
  expect(copied).toBe(baseURL + link)
})

test('"Open link" opens the page a visitor gets, in a tab of its own', async ({
  admin,
  summer,
}) => {
  const link = await shareLink(admin, summer)
  await admin.goto(summer.path)
  await admin.getByRole('link', { name: 'Open', exact: true }).click()

  const opened = admin.context().waitForEvent('page')
  await admin.getByRole('link', { name: 'Open link' }).click()

  const visitorPage = await opened
  await expect(visitorPage).toHaveURL(new RegExp(`${link}$`))
  await expect(visitorPage.getByRole('img', { name: 'a.jpg' })).toBeVisible()
})

test('a link to the ticked photos shows only those', async ({
  admin,
  summer,
  visitor,
}) => {
  await admin.goto(summer.path)
  await admin.getByRole('checkbox', { name: 'Select a.jpg' }).click()
  await admin.getByRole('checkbox', { name: 'Select c.jpg' }).click()
  await expect(admin.getByText('2 of 3 selected')).toBeVisible()

  await admin.getByRole('button', { name: 'Create link to 2 photos' }).click()
  await expect(admin.getByText('2 of 3 photos in this link')).toBeVisible()
  await admin.getByRole('button', { name: 'Create link', exact: true }).click()

  await expect(admin.getByText('2 photos · never expires')).toBeVisible()
  await visitor.goto(await newestLink(admin))
  await expect(visitor.getByRole('img', { name: 'a.jpg' })).toBeVisible()
  await expect(visitor.getByRole('img', { name: 'c.jpg' })).toBeVisible()
  await expect(visitor.getByRole('img', { name: 'b.jpg' })).toHaveCount(0)
})

test('a link that expires says until when, to the admin and the visitor', async ({
  admin,
  summer,
  visitor,
}) => {
  await admin.goto(summer.path)
  await admin
    .getByRole('button', { name: 'Create link to all 3 photos' })
    .click()
  await admin
    .getByRole('combobox', { name: 'Link lifetime' })
    .selectOption('Expires in 1 day')

  await admin.getByRole('button', { name: 'Create link', exact: true }).click()

  await expect(admin.getByText(/3 photos · expires /)).toBeVisible()
  await visitor.goto(await newestLink(admin))
  await expect(
    visitor.getByText(/3 photos, full size, yours to keep · available until /),
  ).toBeVisible()
})

test('a visitor downloads several photos as one ZIP named after the folder', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer))
  const download = visitor.getByRole('button', { name: /Download selected/ })
  await expect(download).toBeDisabled()

  await visitor.getByRole('button', { name: 'Select all' }).click()
  await expect(download).toHaveText('Download selected (3)')
  const saved = visitor.waitForEvent('download')
  await download.click()

  expect((await saved).suggestedFilename()).toBe('summer.zip')
})

test('a visitor downloads a single photo as the photo itself', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer))

  await visitor.getByRole('checkbox', { name: 'Select b.jpg' }).click()
  const saved = visitor.waitForEvent('download')
  await visitor.getByRole('button', { name: 'Download selected (1)' }).click()

  expect((await saved).suggestedFilename()).toBe('b.jpg')
})

test('shift-clicking a tick ticks every photo from the one ticked before', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer))

  await visitor.getByRole('checkbox', { name: 'Select a.jpg' }).click()
  await visitor
    .getByRole('checkbox', { name: 'Select c.jpg' })
    .click({ modifiers: ['Shift'] })

  await expect(
    visitor.getByRole('button', { name: 'Download selected (3)' }),
  ).toBeVisible()
})

test('a visitor downloads every photo of a link at once', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer))

  const saved = visitor.waitForEvent('download')
  await visitor.getByRole('button', { name: 'Download all (3)' }).click()

  expect((await saved).suggestedFilename()).toBe('summer.zip')
})

test('a link tells the day and place of its event', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(
    await shareLink(admin, summer, { event_date: '2026-11-16', place: 'Gym' }),
  )

  await expect(visitor.getByText(/2026.* · Gym$/)).toBeVisible()
})

test('the bar on top of a link leads to the home page', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer))

  await visitor.getByRole('link', { name: 'cherrypic' }).click()

  await expect(visitor).toHaveURL('/')
})

test('a revoked link shows nothing the next time it is opened', async ({
  admin,
  summer,
  visitor,
}) => {
  const link = await shareLink(admin, summer)
  await visitor.goto(link)
  await expect(visitor.getByRole('img', { name: 'a.jpg' })).toBeVisible()
  await admin.goto(summer.path)
  await admin.getByRole('link', { name: 'Open' }).click()

  await admin.getByRole('button', { name: 'Revoke link' }).click()
  await admin
    .getByRole('dialog')
    .getByRole('button', { name: 'Revoke link' })
    .click()

  await expect(
    admin.getByText('Nobody else can see this folder yet'),
  ).toBeVisible()
  await visitor.reload()
  await expect(
    visitor.getByRole('heading', {
      name: 'This link has expired or does not exist',
    }),
  ).toBeVisible()
  await expect(visitor.getByRole('img')).toHaveCount(0)
})

test('revoking a link asks first, and cancelling keeps it working', async ({
  admin,
  summer,
  visitor,
}) => {
  const link = await shareLink(admin, summer)
  await admin.goto(summer.path)
  await admin.getByRole('link', { name: 'Open' }).click()

  await admin.getByRole('button', { name: 'Revoke link' }).click()
  await admin
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel' })
    .click()

  await expect(admin.getByRole('dialog')).toHaveCount(0)
  await visitor.goto(link)
  await expect(visitor.getByRole('img', { name: 'a.jpg' })).toBeVisible()
})

test('a link that was never handed out shows nothing', async ({ visitor }) => {
  await visitor.goto('/s/no-such-token')

  await expect(
    visitor.getByRole('heading', {
      name: 'This link has expired or does not exist',
    }),
  ).toBeVisible()
})
