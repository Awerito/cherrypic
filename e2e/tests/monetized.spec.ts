import type { Page } from '@playwright/test'
import { expect, PHOTOS, shareLink, test } from './fixtures'

/** The public path, "/s/<token>", shown on the newest link of the panel. */
async function newestLink(admin: Page) {
  const shown = await admin.getByTitle('Copy the full link').first().innerText()
  return shown.match(/\/s\/\S+/)![0]
}

/** Checks that a visitor is looking at the monetized view of the folder. */
async function expectMonetized(visitor: Page) {
  await expect(visitor.getByRole('heading', { name: 'summer' })).toBeVisible()
  for (const name of PHOTOS) {
    const photo = visitor.getByRole('img', { name })
    await expect(photo).toHaveAttribute('src', /protected-thumb\.webp/)
    // the protected thumbnail is 240 px on its longest side, and it loaded
    await expect
      .poll(() =>
        photo.evaluate((img: HTMLImageElement) =>
          Math.max(img.naturalWidth, img.naturalHeight),
        ),
      )
      .toBe(240)
  }
  // nothing to pick and nothing to download
  await expect(visitor.getByRole('checkbox')).toHaveCount(0)
  await expect(visitor.getByRole('button', { name: /download/i })).toHaveCount(
    0,
  )
  await expect(visitor.getByRole('button', { name: /select/i })).toHaveCount(0)
}

test('a link created monetized shows watermarked photos and no downloads', async ({
  admin,
  summer,
  visitor,
}) => {
  await admin.goto(summer.path)
  await admin
    .getByRole('button', { name: 'Create link to all 3 photos' })
    .click()
  await admin.getByText('Monetized: watermarked, no free downloads').click()

  await admin.getByRole('button', { name: 'Create link', exact: true }).click()

  await expect(
    admin.getByText('3 photos · never expires · monetized'),
  ).toBeVisible()
  await visitor.goto(await newestLink(admin))
  await expectMonetized(visitor)
})

test('the enlarged photo of a monetized link is the watermarked one', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer, { monetized: true }))

  await visitor.getByRole('button', { name: 'a.jpg' }).click()

  const dialog = visitor.getByRole('dialog')
  const enlarged = dialog.getByRole('img', { name: 'a.jpg' })
  await expect(enlarged).toHaveAttribute('src', /protected-preview\.webp/)
  // the photo of the fixture is 300 px wide: its protected preview is too,
  // since nothing is ever enlarged
  await expect
    .poll(() => enlarged.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(300)
  await expect(dialog.getByRole('checkbox')).toHaveCount(0)
  // stepping through still works
  await visitor.keyboard.press('ArrowRight')
  // the line under the photo says it is a preview, and how large the
  // original is
  await expect(dialog.locator('figcaption')).toHaveText(
    'b.jpg · 2 / 3 · preview · original 200 × 300 px',
  )
})

test('a monetized link gives its cover away as free samples', async ({
  admin,
  summer,
  visitor,
}) => {
  const link = await shareLink(admin, summer, {
    monetized: true,
    cover_ids: [summer.photoIds['b.jpg']],
  })

  await visitor.goto(link)

  await expect(visitor.getByText('3 photos · 1 free sample')).toBeVisible()
  // what is seen is told apart from what is got, with the size of the
  // largest original among the photos that are not free
  await expect(visitor.getByText('What you see here')).toBeVisible()
  await expect(visitor.getByText(/up to 300 × 300 px/)).toBeVisible()
  // both sides show the sample: watermarked, and as it is
  const sample = summer.photoIds['b.jpg']
  await expect(
    visitor.locator('figure', { hasText: 'What you see here' }).locator('img'),
  ).toHaveAttribute('src', new RegExp(`${sample}/protected-thumb\\.webp`))
  await expect(
    visitor.locator('figure', { hasText: 'What you get' }).locator('img'),
  ).toHaveAttribute('src', new RegExp(`${sample}/thumb\\.webp`))
  // every sample downloads at once from the top of the page
  const samples = visitor.waitForEvent('download')
  await visitor.getByRole('button', { name: 'Download the 1 sample' }).click()
  expect((await samples).suggestedFilename()).toBe('b.jpg')
  // the sample apart, as the photo is, and the rest watermarked
  await expect(
    visitor.getByRole('heading', { name: 'Free samples · 1' }),
  ).toBeVisible()
  await expect(
    visitor.getByRole('heading', { name: 'The album · 2 more' }),
  ).toBeVisible()
  await expect(
    visitor.getByRole('button', { name: 'b.jpg' }).getByRole('img'),
  ).toHaveAttribute('src', /\/thumb\.webp/)
  await expect(
    visitor.getByRole('button', { name: 'a.jpg' }).getByRole('img'),
  ).toHaveAttribute('src', /protected-thumb\.webp/)
  // only the sample can be picked, and it downloads
  await expect(visitor.getByRole('checkbox')).toHaveCount(1)
  await visitor.getByRole('checkbox', { name: 'Select b.jpg' }).click()
  const saved = visitor.waitForEvent('download')
  await visitor.getByRole('button', { name: 'Download selected (1)' }).click()
  expect((await saved).suggestedFilename()).toBe('b.jpg')

  // enlarged, the sample comes first and each photo says what it is
  await visitor.getByRole('button', { name: 'b.jpg' }).click()
  const dialog = visitor.getByRole('dialog')
  await expect(dialog.locator('figcaption')).toHaveText(
    'b.jpg · 1 / 3 · free sample',
  )
  await expect(dialog.getByRole('checkbox')).toHaveCount(1)
  await visitor.keyboard.press('ArrowRight')
  await expect(dialog.locator('figcaption')).toHaveText(
    'a.jpg · 2 / 3 · preview · original 300 × 200 px',
  )
  await expect(dialog.getByRole('checkbox')).toHaveCount(0)
})

test('a link is monetized, and freed again, after it was handed out', async ({
  admin,
  summer,
  visitor,
}) => {
  const link = await shareLink(admin, summer)
  await visitor.goto(link)
  await expect(
    visitor.getByRole('button', { name: /Download selected/ }),
  ).toBeVisible()
  await admin.goto(summer.path)

  await admin.getByRole('link', { name: 'Open' }).click()
  await admin.getByText('Monetized: watermarked, no free downloads').click()
  await admin.getByRole('button', { name: 'Save changes' }).click()

  await expect(
    admin.getByText('3 photos · never expires · monetized'),
  ).toBeVisible()
  await visitor.reload()
  await expectMonetized(visitor)

  await admin.getByRole('link', { name: 'Open' }).click()
  await admin.getByText('Monetized: watermarked, no free downloads').click()
  await admin.getByRole('button', { name: 'Save changes' }).click()

  await expect(admin.getByText('3 photos · never expires')).toBeVisible()
  await expect(admin.getByText('monetized', { exact: true })).toHaveCount(0)
  await visitor.reload()
  await expect(
    visitor.getByRole('button', { name: /Download selected/ }),
  ).toBeVisible()
  await expect(visitor.getByRole('img', { name: 'a.jpg' })).toHaveAttribute(
    'src',
    /\/thumb\.webp/,
  )
})
