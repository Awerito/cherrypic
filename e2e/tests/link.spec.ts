import type { Page } from '@playwright/test'
import { expect, shareLink, test } from './fixtures'

const TOURNAMENT = {
  name: 'Torneo de tenis de mesa',
  event_date: '2026-12-12',
  place: 'Gimnasio Municipal',
}

/** Opens the page of a new link to every photo of the folder. */
async function startLink(admin: Page, folderPath: string) {
  await admin.goto(folderPath)
  await admin
    .getByRole('button', { name: 'Create link to all 3 photos' })
    .click()
}

/** The button of the page of a link that creates it. */
const createLink = (admin: Page) =>
  admin.getByRole('button', { name: 'Create link', exact: true })

test('a link does not exist until it is created', async ({ admin, summer }) => {
  await startLink(admin, summer.path)

  // a page of its own, which says that nothing was created
  await expect(admin).toHaveURL(/\/links\/new$/)
  await expect(admin.getByRole('banner')).toContainText('summer/new link')
  await expect(admin.getByText('Not created yet')).toBeVisible()
  await expect(admin.getByText('3 of 3 photos in this link')).toBeVisible()

  // leaving asks first, and going ahead leaves nothing behind
  await admin.getByRole('button', { name: 'Cancel' }).click()
  const dialog = admin.getByRole('dialog')
  await expect(dialog.getByRole('heading')).toHaveText(
    'Leave without creating?',
  )
  await dialog.getByRole('button', { name: 'Discard link' }).click()

  await expect(admin).toHaveURL(new RegExp(`${summer.path}$`))
  await expect(
    admin.getByText('Nobody else can see this folder yet'),
  ).toBeVisible()
})

test('turning back from leaving keeps the link as it was being set up', async ({
  admin,
  summer,
}) => {
  await startLink(admin, summer.path)
  await admin.getByLabel('Title').fill('Final sub 15')

  // the name of the folder in the header leads out of the page as well
  await admin.getByRole('banner').getByRole('link', { name: 'summer' }).click()
  await admin
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel' })
    .click()

  await expect(admin).toHaveURL(/\/links\/new$/)
  await expect(admin.getByLabel('Title')).toHaveValue('Final sub 15')
})

test('the header calls a link by its title, as it is typed', async ({
  admin,
  summer,
}) => {
  await startLink(admin, summer.path)

  await admin.getByLabel('Title').fill('Final sub 15')

  await expect(admin.getByRole('banner')).toContainText('summer/Final sub 15')
  await createLink(admin).click()
  // back in the folder, the new link is there under its title
  await expect(
    admin.getByText('Final sub 15 · 3 photos · never expires'),
  ).toBeVisible()
  await expect(admin.getByText('new', { exact: true })).toBeVisible()
})

test('ticks choose the photos of a link, and stars its cover', async ({
  admin,
  summer,
  visitor,
}) => {
  await startLink(admin, summer.path)
  const star = (name: string) =>
    admin.getByRole('button', { name: `Cover photo: ${name}` })

  await admin.getByRole('checkbox', { name: 'Select b.jpg' }).click()
  await expect(admin.getByText('2 of 3 photos in this link')).toBeVisible()
  // only a photo of the link can go on its cover
  await expect(star('b.jpg')).toHaveCount(0)

  await star('a.jpg').click()
  await star('c.jpg').click()
  await expect(star('a.jpg')).toHaveAttribute('aria-pressed', 'true')
  await expect(admin.getByText('2 cover photos')).toBeVisible()
  // a photo that leaves the link leaves its cover
  await admin.getByRole('checkbox', { name: 'Select c.jpg' }).click()
  await expect(admin.getByText('1 cover photo', { exact: true })).toBeVisible()

  await createLink(admin).click()

  // in the folder, pointing at the link shows its photo and its star
  // the mouse comes from elsewhere on the page, as a hand moves it: jumping
  // straight from the button that just went away is not entering the row
  await admin.getByRole('heading', { name: 'Share' }).hover()
  await admin.getByText('1 photo · never expires').hover()
  await expect(
    admin.getByRole('img', { name: 'On the cover: a.jpg' }),
  ).toBeVisible()
  // and the visitor gets the one photo
  const path = await admin.getByTitle('Copy the full link').innerText()
  await visitor.goto(path.match(/\/s\/\S+/)![0])
  await expect(visitor.getByRole('img', { name: 'a.jpg' })).toBeVisible()
  await expect(visitor.getByRole('img')).toHaveCount(1)
})

test('two stars pressed in the same instant both count', async ({
  admin,
  summer,
}) => {
  await startLink(admin, summer.path)
  await expect(
    admin.getByRole('button', { name: 'Cover photo: c.jpg' }),
  ).toBeVisible()

  // both clicks land before the page is drawn again
  await admin.evaluate(() => {
    for (const name of ['a.jpg', 'c.jpg']) {
      document
        .querySelector<HTMLElement>(`[aria-label="Cover photo: ${name}"]`)!
        .click()
    }
  })

  await expect(admin.getByText('2 cover photos')).toBeVisible()
})

test('a link changes only when its changes are saved', async ({
  admin,
  summer,
  visitor,
}) => {
  const link = await shareLink(admin, summer)
  await admin.goto(summer.path)
  await admin.getByRole('link', { name: 'Open' }).click()
  const save = admin.getByRole('button', { name: 'Save changes' })
  const download = visitor.getByRole('button', { name: /Download selected/ })

  // nothing to save yet, and nothing to lose by going back
  await expect(save).toBeDisabled()
  await expect(
    admin.getByRole('button', { name: 'Back to summer' }),
  ).toBeVisible()

  await admin.getByText('Monetized: watermarked, no free downloads').click()

  await expect(admin.getByText('Changes not saved yet')).toBeVisible()
  // the visitor still gets the link as it was
  await visitor.goto(link)
  await expect(download).toBeVisible()

  await save.click()

  await expect(
    admin.getByText('3 photos · never expires · monetized'),
  ).toBeVisible()
  await visitor.reload()
  await expect(visitor.getByRole('img', { name: 'a.jpg' })).toBeVisible()
  await expect(download).toHaveCount(0)
})

test('the end of a link can be moved from its page', async ({
  admin,
  summer,
}) => {
  await shareLink(admin, summer)
  await admin.goto(summer.path)
  await admin.getByRole('link', { name: 'Open' }).click()
  const lifetime = admin.getByRole('combobox', { name: 'Link lifetime' })
  // it starts on leaving the end of the link where it is
  await expect(lifetime.locator('option:checked')).toHaveText(
    'Unchanged: never expires',
  )

  await lifetime.selectOption('Expires in 1 day')
  await admin.getByRole('button', { name: 'Save changes' }).click()

  await expect(admin.getByText(/3 photos · expires /)).toBeVisible()
})

test('a link is published as the announced event', async ({
  admin,
  summer,
}) => {
  await admin.request.put('/api/announcement', { data: TOURNAMENT })
  const announced = async () =>
    (await admin.request.get('/api/announcement')).json()
  await startLink(admin, summer.path)
  await expect(
    admin.getByText(/You announced Torneo de tenis de mesa/),
  ).toBeVisible()

  await admin.getByRole('button', { name: 'Publish as this event' }).click()

  // the link takes the name, the day and the place of the event, on top
  await expect(admin.getByRole('banner')).toContainText(
    'summer/Torneo de tenis de mesa',
  )
  await expect(admin.getByLabel('Date of the event')).toHaveValue('2026-12-12')
  await expect(admin.getByLabel('Place')).toHaveValue('Gimnasio Municipal')
  await expect(
    admin.getByRole('checkbox', { name: 'Show on the home page' }),
  ).toBeChecked()
  await expect(
    admin.getByRole('checkbox', { name: 'On top, as the latest event' }),
  ).toBeChecked()
  await expect(admin.getByText(/You announced/)).toHaveCount(0)
  // the announcement stays up until the link exists
  expect(await announced()).toEqual(TOURNAMENT)

  await createLink(admin).click()

  await expect(
    admin.getByText(
      'Torneo de tenis de mesa · 3 photos · never expires · on top of the home page',
    ),
  ).toBeVisible()
  expect(await announced()).toBeNull()
})
