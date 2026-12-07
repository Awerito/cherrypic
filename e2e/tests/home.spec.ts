import { expect, PHOTOS, test } from './fixtures'

test('the home page is bare until a folder is put on it', async ({
  summer,
  visitor,
}) => {
  await visitor.goto('/')

  await expect(
    visitor.getByRole('heading', { name: 'cherrypic' }),
  ).toBeVisible()
  await expect(visitor.getByRole('img')).toHaveCount(0)
})

test('a folder put on home is what anyone sees at the front page', async ({
  admin,
  summer,
  visitor,
}) => {
  await admin.goto(summer.path)

  await admin.getByRole('button', { name: 'Put on home' }).click()

  await expect(admin.getByRole('button', { name: 'On home' })).toBeVisible()
  await visitor.goto('/')
  await expect(visitor.getByRole('heading', { name: 'summer' })).toBeVisible()
  for (const name of PHOTOS) {
    await expect(visitor.getByRole('img', { name })).toBeVisible()
  }
})

test('a folder taken off home stops being public', async ({
  admin,
  summer,
  visitor,
}) => {
  await admin.request.put(`/api/folders/${summer.id}/home`, {
    data: { on_home: true },
  })
  await admin.goto(summer.path)

  await admin.getByRole('button', { name: 'On home' }).click()

  await expect(admin.getByRole('button', { name: 'Put on home' })).toBeVisible()
  await visitor.goto('/')
  await expect(
    visitor.getByRole('heading', { name: 'cherrypic' }),
  ).toBeVisible()
  await expect(visitor.getByRole('img')).toHaveCount(0)
})
