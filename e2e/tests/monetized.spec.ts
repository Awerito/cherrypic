import type { Page } from '@playwright/test'
import {
  expect,
  EXTRA,
  LARGE,
  PHOTOS,
  shareLink,
  storePhoto,
  test,
} from './fixtures'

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
  // nothing to download: every tick puts a photo in the cart
  await expect(visitor.getByRole('checkbox', { name: /^Select/ })).toHaveCount(
    0,
  )
  await expect(
    visitor.getByRole('checkbox', { name: /in the cart$/ }),
  ).toHaveCount(PHOTOS.length)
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
  // it can be put in the cart, not picked to download
  await expect(
    dialog.getByRole('checkbox', { name: 'Put a.jpg in the cart' }),
  ).toBeVisible()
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
  // only the sample is picked to download, and it downloads
  await expect(visitor.getByRole('checkbox', { name: /^Select/ })).toHaveCount(
    1,
  )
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
  await expect(
    dialog.getByRole('checkbox', { name: 'Select b.jpg' }),
  ).toBeVisible()
  await visitor.keyboard.press('ArrowRight')
  await expect(dialog.locator('figcaption')).toHaveText(
    'a.jpg · 2 / 3 · preview · original 300 × 200 px',
  )
  await expect(
    dialog.getByRole('checkbox', { name: 'Put a.jpg in the cart' }),
  ).toBeVisible()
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

// The two tests below answer in place of the backend and of Flow. The service
// worker of the site is kept out of them: with it, now and then a request of
// the page goes past the test and reaches the real backend.
test.describe('answered by the test', () => {
  test.use({ serviceWorkers: 'block' })

  test('the cart buys 4 photos at least, and sends the buyer to Flow', async ({
    admin,
    summer,
    visitor,
  }) => {
    // five photos, none of them a free sample
    await storePhoto(admin, summer, EXTRA)
    await storePhoto(admin, summer, LARGE)
    await visitor.goto(await shareLink(admin, summer, { monetized: true }))
    // Flow is not reached from the suite: the order is answered here, as the
    // backend would, and the page of Flow stands in as an empty one
    let asked: { photo_ids: string[]; email: string; key: string } | undefined
    await visitor.route('**/api/s/*/orders', async (route) => {
      asked = route.request().postDataJSON()
      await route.fulfill({
        json: {
          token: 'order-token',
          pay_url: 'https://flow.test/pay?token=x',
        },
      })
    })
    await visitor.route('https://flow.test/**', (route) =>
      route.fulfill({ body: 'Flow' }),
    )

    for (const name of ['a.jpg', 'b.jpg', 'c.jpg']) {
      await visitor
        .getByRole('checkbox', { name: `Put ${name} in the cart` })
        .click()
    }
    await visitor.getByRole('button', { name: 'Cart, 3 photos' }).click()
    await expect(visitor.getByText(/Pick 1 more/)).toBeVisible()
    await expect(visitor.getByRole('button', { name: 'Buy' })).toBeDisabled()
    await visitor.getByRole('button', { name: 'Close' }).click()

    await visitor
      .getByRole('checkbox', { name: 'Put d.jpg in the cart' })
      .click()
    await visitor.getByRole('button', { name: 'Cart, 4 photos' }).click()
    await expect(visitor.getByText('4 photos · $400')).toBeVisible()
    // a photo taken out of the cart from its drawer
    await visitor.getByRole('button', { name: 'Take d.jpg out' }).click()
    await expect(visitor.getByText('3 photos · $300')).toBeVisible()
    await visitor.getByRole('button', { name: 'Close' }).click()
    await visitor
      .getByRole('checkbox', { name: 'Put d.jpg in the cart' })
      .click()
    await visitor.getByRole('button', { name: 'Cart, 4 photos' }).click()

    await visitor.getByRole('button', { name: 'Buy' }).click()
    await visitor
      .getByLabel('Your email, for the receipt')
      .fill('buyer@cherrypic.cl')
    await visitor.getByRole('button', { name: 'Pay $400 at Flow' }).click()

    await expect(visitor).toHaveURL('https://flow.test/pay?token=x')
    expect(asked?.photo_ids).toHaveLength(4)
    expect(asked?.email).toBe('buyer@cherrypic.cl')
    expect(asked?.key.length).toBeGreaterThanOrEqual(16)
  })

  test('the page of a purchase follows its payment until the photos download', async ({
    visitor,
  }) => {
    // the purchase as the backend tells it: waiting for Flow the first time it
    // is asked, paid and with its ZIP ready from then on
    let asked = 0
    await visitor.route('**/api/orders/order-token', (route) => {
      asked += 1
      const order = { title: 'summer', amount: 400, photo_count: 4 }
      return route.fulfill({
        json:
          asked === 1
            ? { ...order, status: 'pending', download_url: null }
            : {
                ...order,
                status: 'paid',
                download_url: 'https://storage.test/orders/order-token.zip',
              },
      })
    })

    await visitor.goto('/orders/order-token')

    await expect(visitor.getByText('Waiting for Flow')).toBeVisible()
    await expect(visitor.getByText('Paid', { exact: true })).toBeVisible()
    await expect(
      visitor.getByRole('heading', { name: '4 photos of summer' }),
    ).toBeVisible()
    await expect(
      visitor.getByRole('link', { name: 'Download the 4 photos' }),
    ).toHaveAttribute('href', 'https://storage.test/orders/order-token.zip')
  })
})
