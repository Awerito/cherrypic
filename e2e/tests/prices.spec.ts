import { expect, PRICES, test } from './fixtures'

test('the admin sets the prices from the gear, over the folders', async ({
  admin,
}) => {
  await admin.goto('/admin')
  await admin.getByRole('button', { name: 'More' }).click()
  await admin.getByRole('menuitem', { name: 'Prices' }).click()
  const dialog = admin.getByRole('dialog')
  // what a buyer pays as the prices stand
  await expect(dialog.getByRole('row', { name: '4 photos $400' })).toBeVisible()
  await expect(
    dialog.getByRole('row', { name: /^20 photos\s*−10%\s*\$1\.800$/ }),
  ).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()

  await dialog.getByLabel('Price per photo').fill('150')
  await dialog.getByLabel('Discount from').fill('10')
  await dialog.getByRole('button', { name: 'Save' }).click()

  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()
  await expect(dialog.getByRole('row', { name: '4 photos $600' })).toBeVisible()
  expect(await (await admin.request.get('/api/prices')).json()).toEqual({
    ...PRICES,
    price_per_photo: 150,
    discount_from: 10,
  })
  // closing it leaves the admin on the folders
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toBeHidden()
  await expect(admin).toHaveURL('/admin')
})

test('prices that Flow cannot charge are not saved', async ({ admin }) => {
  await admin.goto('/admin')
  await admin.getByRole('button', { name: 'More' }).click()
  await admin.getByRole('menuitem', { name: 'Prices' }).click()
  const dialog = admin.getByRole('dialog')

  await dialog.getByLabel('Price per photo').fill('80')

  await expect(dialog.getByRole('alert')).toHaveText(
    '4 photos would cost $320: Flow takes no payment under $350',
  )
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()
})
