import { devices, type Locator, type Page } from '@playwright/test'
import { expect, LARGE, shareLink, storePhoto, test } from './fixtures'

// the photos of the fixture are one flat colour each: a.jpg is tomato red,
// b.jpg sea green and c.jpg royal blue

/**
 * Reads what a colour canvas shows right now: what share of it is painted,
 * the average colour of that paint, and where its leftmost painted pixel is.
 */
const paint = (canvas: Locator) =>
  canvas.evaluate((element: HTMLCanvasElement) => {
    const { width, height } = element
    const { data } = element.getContext('2d')!.getImageData(0, 0, width, height)
    let pixels = 0
    let red = 0
    let green = 0
    let blue = 0
    let left = width
    for (let i = 0; i < data.length; i += 4) {
      // the fourth byte of a pixel is how solid it is: faded edges are left out
      if (data[i + 3] < 200) continue
      pixels++
      red += data[i]
      green += data[i + 1]
      blue += data[i + 2]
      left = Math.min(left, (i / 4) % width)
    }
    return {
      share: pixels / (width * height),
      red: pixels && red / pixels,
      green: pixels && green / pixels,
      blue: pixels && blue / pixels,
      left,
    }
  })

/**
 * Makes the rain fall the same way every time: a drop every 0.62 s, in the
 * middle of its photo. Left to chance, no drop may land while a test looks.
 */
const steadyRain = (page: Page) =>
  page.addInitScript(() => {
    Math.random = () => 0.5
  })

test('a plain link shows its photos as they are, with nothing over them', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer))
  await expect(visitor.getByRole('img', { name: 'a.jpg' })).toBeVisible()
  await expect(visitor.locator('canvas')).toHaveCount(0)

  await visitor.getByRole('button', { name: 'a.jpg' }).click()

  await expect(visitor.getByRole('dialog')).toBeVisible()
  await expect(visitor.locator('canvas')).toHaveCount(0)
})

test('colour rains on the thumbnails of a monetized link', async ({
  admin,
  summer,
  visitor,
}) => {
  await steadyRain(visitor)
  await visitor.goto(await shareLink(admin, summer, { monetized: true }))

  // one canvas over each of the three thumbnails
  await expect(visitor.locator('li canvas')).toHaveCount(3)
  const over = (name: string) =>
    visitor.getByRole('button', { name }).locator('canvas')
  // it rains only on what is on screen: the photos are under the head
  await over('a.jpg').scrollIntoViewIfNeeded()

  // a drop lands on each within moments, in the colour of its own photo
  await expect
    .poll(async () => (await paint(over('a.jpg'))).share)
    .toBeGreaterThan(0)
  const onRed = await paint(over('a.jpg'))
  expect(onRed.red).toBeGreaterThan(onRed.blue + 40)

  await expect
    .poll(async () => (await paint(over('c.jpg'))).share)
    .toBeGreaterThan(0)
  const onBlue = await paint(over('c.jpg'))
  expect(onBlue.blue).toBeGreaterThan(onBlue.red + 40)
})

test('the rain covers a thumbnail only in part: the photo stays black and white', async ({
  admin,
  summer,
  visitor,
}) => {
  await steadyRain(visitor)
  await visitor.goto(await shareLink(admin, summer, { monetized: true }))
  const canvas = visitor
    .getByRole('button', { name: 'a.jpg' })
    .locator('canvas')
  // it rains only on what is on screen: the photos are under the head
  await canvas.scrollIntoViewIfNeeded()

  // looked at many times over three seconds, it is never all colour
  let most = 0
  for (let look = 0; look < 30; look++) {
    most = Math.max(most, (await paint(canvas)).share)
    await visitor.waitForTimeout(100)
  }
  expect(most).toBeGreaterThan(0)
  expect(most).toBeLessThan(0.8)
})

test('a lamp of colour follows the mouse over the enlarged photo', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer, { monetized: true }))
  await visitor.getByRole('button', { name: 'a.jpg' }).click()
  const dialog = visitor.getByRole('dialog')
  const lamp = dialog.locator('canvas')
  await expect(lamp).toHaveCount(1)

  // away from the photo, in a corner of the window: all black and white
  await visitor.mouse.move(2, 2)
  await expect.poll(async () => (await paint(lamp)).share).toBe(0)

  // over the photo: a circle of its colour, a fifth of its longest side in
  // radius, which on this 3:2 photo covers about a sixth of it
  await dialog.locator('figure').hover()
  const lit = await paint(lamp)
  expect(lit.share).toBeGreaterThan(0.08)
  expect(lit.share).toBeLessThan(0.25)
  expect(lit.red).toBeGreaterThan(lit.blue + 40)

  // it moves with the mouse: to the left edge of the photo, and so does it
  const box = (await dialog.locator('figure').boundingBox())!
  await visitor.mouse.move(box.x + 10, box.y + box.height / 2)
  expect((await paint(lamp)).left).toBe(0)

  // and goes out when the mouse leaves
  await visitor.mouse.move(2, 2)
  await expect.poll(async () => (await paint(lamp)).share).toBe(0)
})

test('the lamp shows the colour of whichever photo is enlarged', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer, { monetized: true }))
  await visitor.getByRole('button', { name: 'a.jpg' }).click()
  const dialog = visitor.getByRole('dialog')

  await visitor.keyboard.press('ArrowRight')
  await visitor.keyboard.press('ArrowRight')
  await expect(dialog.locator('figcaption')).toContainText('c.jpg · 3 / 3')
  await dialog.locator('figure').hover()

  const lit = await paint(dialog.locator('canvas'))
  expect(lit.share).toBeGreaterThan(0)
  expect(lit.blue).toBeGreaterThan(lit.red + 40)
})

test('on a phone, a wave of colour crosses the enlarged photo by itself', async ({
  admin,
  summer,
  browser,
  baseURL,
}) => {
  // a phone has nothing to hover with: no pointer for a lamp to follow
  const context = await browser.newContext({ ...devices['Pixel 7'], baseURL })
  const phone = await context.newPage()
  await phone.goto(await shareLink(admin, summer, { monetized: true }))
  // the rain falls on the grid here too
  await expect(phone.locator('li canvas')).toHaveCount(3)

  await phone.getByRole('button', { name: 'a.jpg' }).tap()
  const wave = phone.getByRole('dialog').locator('canvas')
  await expect(wave).toHaveCount(1)

  // nobody touches the photo, and colour comes over it anyway
  await expect
    .poll(async () => (await paint(wave)).share, { timeout: 8000 })
    .toBeGreaterThan(0.02)
  const once = await paint(wave)
  expect(once.red).toBeGreaterThan(once.blue + 40)
  // a band, not the whole photo
  expect(once.share).toBeLessThan(0.6)

  // and it travels: a moment later it is somewhere else
  await expect
    .poll(async () => (await paint(wave)).left, { timeout: 4000 })
    .not.toBe(once.left)
  await context.close()
})

test('the page takes three quarters of a wide window, and all of a narrow one', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer))
  await admin.goto(summer.path)

  for (const page of [visitor, admin]) {
    await page.setViewportSize({ width: 2000, height: 900 })
    await expect
      .poll(async () => (await page.locator('main').boundingBox())!.width)
      .toBe(1500)

    await page.setViewportSize({ width: 600, height: 900 })
    await expect
      .poll(async () => (await page.locator('main').boundingBox())!.width)
      .toBe(600)
  }
})

test('an enlarged photo fills the same space whether monetized or not', async ({
  admin,
  summer,
  visitor,
}) => {
  await storePhoto(admin, summer, LARGE)
  const enlarged = visitor.getByRole('dialog').getByRole('img')
  const shown = async () => Math.round((await enlarged.boundingBox())!.width)

  await visitor.goto(await shareLink(admin, summer))
  await visitor.getByRole('button', { name: 'wide.jpg' }).click()
  // its preview file is 1600 px wide
  await expect
    .poll(() => enlarged.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(1600)
  const plain = await shown()

  await visitor.goto(await shareLink(admin, summer, { monetized: true }))
  await visitor.getByRole('button', { name: 'wide.jpg' }).click()
  // the monetized one is a 600 px file, stretched over the same space
  await expect
    .poll(() => enlarged.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(600)
  expect(await shown()).toBe(plain)
  expect(plain).toBeGreaterThan(600)
})

test('an enlarged photo never spills out of a narrow window', async ({
  admin,
  summer,
  visitor,
}) => {
  await storePhoto(admin, summer, LARGE)
  await visitor.setViewportSize({ width: 400, height: 800 })
  await visitor.goto(await shareLink(admin, summer, { monetized: true }))

  await visitor.getByRole('button', { name: 'wide.jpg' }).click()

  const box = (await visitor
    .getByRole('dialog')
    .getByRole('img')
    .boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(400)
  // still in the proportions of the photo, 4 to 3
  expect(box.width / box.height).toBeCloseTo(4 / 3, 1)
})
