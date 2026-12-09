import { expect, test } from './fixtures'

test('the admin goes from the folders to the purchases and back', async ({
  admin,
}) => {
  await admin.goto('/admin')

  await admin.getByRole('link', { name: 'Purchases' }).click()

  await expect(admin).toHaveURL('/admin/purchases')
  await expect(admin.getByRole('heading', { name: 'Purchases' })).toBeVisible()
  await expect(admin.getByText('No purchases yet')).toBeVisible()

  await admin.getByRole('link', { name: 'Folders' }).click()

  await expect(admin).toHaveURL('/admin')
})
