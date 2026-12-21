import { expect, shareLink, test } from './fixtures'

// every test starts as a visitor with the first photo of a link enlarged
test.beforeEach(async ({ admin, summer, visitor }) => {
  await visitor.goto(await shareLink(admin, summer))
  await visitor.getByRole('button', { name: 'a.jpg' }).click()
  await expect(visitor.getByRole('dialog')).toBeVisible()
})

test('the controls stay hidden until the mouse is over the photo', async ({
  visitor,
}) => {
  const dialog = visitor.getByRole('dialog')
  const next = dialog.getByRole('button', { name: 'Next photo' })
  const caption = dialog.locator('figcaption')

  // a corner of the window, away from the photo
  await visitor.mouse.move(2, 2)
  await expect(next.locator('..')).toHaveCSS('opacity', '0')
  await expect(caption).toHaveCSS('opacity', '0')

  await dialog.locator('figure').hover()
  await expect(next.locator('..')).toHaveCSS('opacity', '1')
  await expect(caption).toHaveCSS('opacity', '1')
  await expect(caption).toHaveText('a.jpg · 1 / 3')
})

test('the arrows at the sides step through the photos', async ({ visitor }) => {
  const dialog = visitor.getByRole('dialog')
  const caption = dialog.locator('figcaption')
  // the first photo has nothing before it
  await expect(
    dialog.getByRole('button', { name: 'Previous photo' }),
  ).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Next photo' }).click()
  await expect(caption).toHaveText('b.jpg · 2 / 3')
  await dialog.getByRole('button', { name: 'Next photo' }).click()
  await expect(caption).toHaveText('c.jpg · 3 / 3')
  // and the last one nothing after it
  await expect(dialog.getByRole('button', { name: 'Next photo' })).toHaveCount(
    0,
  )

  await dialog.getByRole('button', { name: 'Previous photo' }).click()
  await expect(caption).toHaveText('b.jpg · 2 / 3')
})

test('an arrow stays under the mouse that hovers it', async ({ visitor }) => {
  const dialog = visitor.getByRole('dialog')
  const next = dialog.getByRole('button', { name: 'Next photo' })
  const box = (await next.boundingBox())!
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }

  await visitor.mouse.move(centre.x, centre.y)

  // hovering presses the button down a few pixels. Looked at several times
  // over a moment, it must never have moved out from under the mouse
  for (let look = 0; look < 6; look++) {
    const now = (await next.boundingBox())!
    expect(centre.x).toBeGreaterThan(now.x)
    expect(centre.x).toBeLessThan(now.x + now.width)
    expect(centre.y).toBeGreaterThan(now.y)
    expect(centre.y).toBeLessThan(now.y + now.height)
    await visitor.waitForTimeout(50)
  }
  await visitor.mouse.click(centre.x, centre.y)
  await expect(dialog.locator('figcaption')).toHaveText('b.jpg · 2 / 3')
})

test('the arrow keys step through the photos and Escape closes', async ({
  visitor,
}) => {
  const dialog = visitor.getByRole('dialog')

  await visitor.keyboard.press('ArrowRight')
  await expect(dialog.locator('figcaption')).toHaveText('b.jpg · 2 / 3')
  await visitor.keyboard.press('ArrowLeft')
  await expect(dialog.locator('figcaption')).toHaveText('a.jpg · 1 / 3')

  await visitor.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('the X closes the photo', async ({ visitor }) => {
  await visitor
    .getByRole('dialog')
    .getByRole('button', { name: 'Close' })
    .click()

  await expect(visitor.getByRole('dialog')).toHaveCount(0)
})

test('a click outside the photo closes it', async ({ visitor }) => {
  // a corner of the window, on the dark backdrop
  await visitor.mouse.click(2, 2)

  await expect(visitor.getByRole('dialog')).toHaveCount(0)
})

test('a photo is ticked from its enlarged view, not downloaded from it', async ({
  visitor,
}) => {
  const dialog = visitor.getByRole('dialog')
  await expect(dialog.getByRole('link', { name: /download/i })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: /download/i })).toHaveCount(0)

  await dialog.getByRole('checkbox', { name: 'Select a.jpg' }).click()
  await visitor.keyboard.press('Escape')

  await expect(
    visitor.getByRole('button', { name: 'Download selected (1)' }),
  ).toBeVisible()
  await expect(
    visitor.getByRole('checkbox', { name: 'Select a.jpg' }),
  ).toBeChecked()
})

// The test below holds a file of the storage until it says so. The service
// worker of the site is kept out of it: with it, now and then a request of
// the page goes past the test.
test.describe('answered by the test', () => {
  test.use({ serviceWorkers: 'block' })

  test('the thumbnail stands for the next photo until its large file arrives', async ({
    summer,
    visitor,
  }) => {
    const next = summer.photoIds['b.jpg']
    // the large file of b.jpg is on its way for as long as the test says
    let arrive = () => {}
    const held = new Promise<void>((resolve) => (arrive = resolve))
    await visitor.route(
      (url) => url.pathname.endsWith(`${next}/preview.webp`),
      async (route) => {
        await held
        await route.continue()
      },
    )
    const dialog = visitor.getByRole('dialog')
    const large = dialog.getByRole('img', { name: 'b.jpg' })
    const thumbnail = dialog.locator(`img[src*="${next}/thumb.webp"]`)

    await visitor.keyboard.press('ArrowRight')

    // nothing of a.jpg is left, and b.jpg is there in its own shape, 2 to 3,
    // by its thumbnail alone
    await expect(dialog.getByRole('img', { name: 'a.jpg' })).toHaveCount(0)
    await expect(large).toHaveCSS('opacity', '0')
    await expect
      .poll(() =>
        thumbnail.evaluate(
          (img: HTMLImageElement) => img.naturalWidth / img.naturalHeight,
        ),
      )
      .toBeCloseTo(2 / 3, 1)
    await expect
      .poll(async () => {
        const box = (await thumbnail.boundingBox())!
        return box.width / box.height
      })
      .toBeCloseTo(2 / 3, 1)

    arrive()

    await expect(large).toHaveCSS('opacity', '1')
  })
})
