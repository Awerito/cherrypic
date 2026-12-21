import { expect, shareLink, test } from './fixtures'

test.describe('in a browser in Spanish', () => {
  test.use({ locale: 'es-CL' })

  test('the site is in Spanish', async ({ admin, summer, visitor }) => {
    await visitor.goto(await shareLink(admin, summer))

    await expect(
      visitor.getByRole('button', { name: 'Descargar todas (3)' }),
    ).toBeVisible()
    await expect(visitor.locator('html')).toHaveAttribute('lang', 'es')
  })
})

test.describe('in a browser in a language the site is not written in', () => {
  test.use({ locale: 'fr-FR' })

  test('the site is in Spanish', async ({ admin, summer, visitor }) => {
    await visitor.goto(await shareLink(admin, summer))

    await expect(
      visitor.getByRole('button', { name: 'Descargar todas (3)' }),
    ).toBeVisible()
  })
})

test('a browser in English gets the site in English', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer))

  await expect(
    visitor.getByRole('button', { name: 'Download all (3)' }),
  ).toBeVisible()
  await expect(visitor.locator('html')).toHaveAttribute('lang', 'en')
})

test('a language chosen by hand is kept for the next visit', async ({
  admin,
  summer,
  visitor,
}) => {
  await visitor.goto(await shareLink(admin, summer))

  await visitor.getByRole('button', { name: 'Language' }).click()
  await visitor.getByRole('menuitem', { name: 'Español' }).click()

  await expect(
    visitor.getByRole('button', { name: 'Descargar todas (3)' }),
  ).toBeVisible()

  // the choice is over the language of the browser, which is English
  await visitor.reload()
  await expect(
    visitor.getByRole('button', { name: 'Descargar todas (3)' }),
  ).toBeVisible()
})

test('the admin chooses the language too', async ({ admin }) => {
  await admin.goto('/admin')

  await admin.getByRole('button', { name: 'Language' }).click()
  await admin.getByRole('menuitem', { name: 'Español' }).click()

  await expect(admin.getByRole('link', { name: 'Carpetas' })).toBeVisible()
})
