import { expect, test } from './fixtures'

test('the name in the header renames the folder', async ({ admin, summer }) => {
  await admin.goto(summer.path)
  const name = admin.getByRole('textbox', { name: 'Folder name' })
  await expect(name).toHaveValue('summer')

  await name.fill('  winter  ')
  await name.press('Enter')

  // trimmed in the field at once, before the backend has it
  await expect(name).toHaveValue('winter')
  // saved: the backend is asked, since nothing on the page tells when
  await expect
    .poll(async () => {
      const folder = await admin.request.get(`/api/folders/${summer.id}`)
      return (await folder.json()).name
    })
    .toBe('winter')
  // and still there after loading the page again
  await admin.reload()
  await expect(name).toHaveValue('winter')
})

test('Escape, or an empty name, puts the old name back', async ({
  admin,
  summer,
}) => {
  await admin.goto(summer.path)
  const name = admin.getByRole('textbox', { name: 'Folder name' })
  await expect(name).toHaveValue('summer')

  await name.fill('winter')
  await name.press('Escape')
  await expect(name).toHaveValue('summer')

  await name.fill('   ')
  await name.press('Enter')
  await expect(name).toHaveValue('summer')

  await admin.reload()
  await expect(name).toHaveValue('summer')
})

test('the name of another folder is refused, saying why', async ({
  admin,
  summer,
}) => {
  await admin.request.post('/api/folders', { data: { name: 'winter' } })
  await admin.goto(summer.path)
  const name = admin.getByRole('textbox', { name: 'Folder name' })
  await expect(name).toHaveValue('summer')

  await name.fill('winter')
  await name.press('Enter')

  await expect(admin.getByRole('alert')).toHaveText(
    'Another folder is already called "winter"',
  )
  await expect(name).toHaveValue('summer')
  // touching the name again clears the message
  await name.focus()
  await expect(admin.getByRole('alert')).toHaveCount(0)
})

test('ticked photos are deleted after confirming', async ({
  admin,
  summer,
}) => {
  await admin.goto(summer.path)
  await admin.getByRole('checkbox', { name: 'Select a.jpg' }).click()

  await admin.getByRole('button', { name: 'Delete 1 photo' }).click()
  const dialog = admin.getByRole('dialog')
  await expect(dialog.getByRole('heading')).toHaveText('Delete 1 photo?')
  await dialog.getByRole('button', { name: 'Delete 1 photo' }).click()

  await expect(admin.getByRole('img', { name: 'a.jpg' })).toHaveCount(0)
  await expect(admin.getByRole('img', { name: 'b.jpg' })).toBeVisible()
  await expect(admin.getByText('0 of 2 selected')).toBeVisible()
})

test('cancelling a deletion keeps everything', async ({ admin, summer }) => {
  await admin.goto(summer.path)
  await admin.getByRole('checkbox', { name: 'Select a.jpg' }).click()

  await admin.getByRole('button', { name: 'Delete 1 photo' }).click()
  await admin
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel' })
    .click()

  await expect(admin.getByRole('dialog')).toHaveCount(0)
  await expect(admin.getByRole('img', { name: 'a.jpg' })).toBeVisible()
  await expect(admin.getByText('1 of 3 selected')).toBeVisible()
})

test('deleting every photo deletes the folder too, and says so first', async ({
  admin,
  summer,
}) => {
  await admin.goto(summer.path)
  await admin.getByRole('button', { name: 'Select all' }).click()

  await admin.getByRole('button', { name: 'Delete 3 photos' }).click()
  const dialog = admin.getByRole('dialog')
  await expect(dialog).toContainText('the folder is deleted too')
  await dialog.getByRole('button', { name: 'Delete 3 photos' }).click()

  await expect(admin).toHaveURL('/admin')
  await expect(admin.getByText('No folders yet')).toBeVisible()
})

test('"Delete folder" removes the folder after confirming', async ({
  admin,
  summer,
}) => {
  await admin.goto(summer.path)

  await admin.getByRole('button', { name: 'Delete folder' }).click()
  const dialog = admin.getByRole('dialog')
  await expect(dialog.getByRole('heading')).toHaveText('Delete "summer"?')
  await dialog.getByRole('button', { name: 'Delete folder' }).click()

  await expect(admin).toHaveURL('/admin')
  await expect(admin.getByText('No folders yet')).toBeVisible()
  await admin.goto(summer.path)
  await expect(admin.getByText('Folder not found')).toBeVisible()
})

test('the list shows each folder with its count and its links', async ({
  admin,
  summer,
}) => {
  await admin.request.post(`/api/folders/${summer.id}/shares`, { data: {} })

  await admin.goto('/admin')

  const card = admin.getByRole('link', { name: /summer/ })
  await expect(card.getByText('3 photos', { exact: true })).toBeVisible()
  await expect(card).toContainText('1 link')
  // the whole card names the folder on hover
  await expect(card).toHaveAttribute('title', 'summer')
})
