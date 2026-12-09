import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const announced = async (admin: Page) =>
  (await admin.request.get('/api/announcement')).json()

test('an event is announced from the folder list', async ({ admin }) => {
  await admin.goto('/admin')
  await expect(admin.getByText('Nothing announced')).toBeVisible()

  await admin.getByRole('button', { name: 'Announce' }).click()
  const dialog = admin.getByRole('dialog')
  const announce = dialog.getByRole('button', { name: 'Announce' })
  // an event needs a name
  await expect(announce).toBeDisabled()
  await dialog.getByLabel('Name').fill('Torneo de tenis de mesa')
  await dialog.getByLabel('Date').fill('2026-12-12')
  await dialog.getByLabel('Place').fill('Gimnasio Municipal')
  await announce.click()

  // the form closes, and the line over the folders tells the event
  await expect(dialog).toBeHidden()
  await expect(
    admin.getByText(
      'Torneo de tenis de mesa · Dec 12, 2026 · Gimnasio Municipal',
    ),
  ).toBeVisible()
  expect(await announced(admin)).toEqual({
    name: 'Torneo de tenis de mesa',
    event_date: '2026-12-12',
    place: 'Gimnasio Municipal',
  })
  // and it is still there the next time the page is opened
  await admin.reload()
  await admin.getByRole('button', { name: 'Edit' }).click()
  await expect(dialog.getByLabel('Name')).toHaveValue('Torneo de tenis de mesa')
  await expect(dialog.getByLabel('Date')).toHaveValue('2026-12-12')
})

test('an announced event is changed and taken down', async ({ admin }) => {
  await admin.request.put('/api/announcement', {
    data: { name: 'Torneo', event_date: '2026-12-12', place: 'Gimnasio' },
  })
  await admin.goto('/admin')
  await admin.getByRole('button', { name: 'Edit' }).click()
  const dialog = admin.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()

  await dialog.getByLabel('Name').fill('Corrida nocturna')
  await dialog.getByLabel('Date').fill('')
  await dialog.getByRole('button', { name: 'Save' }).click()

  await expect(dialog).toBeHidden()
  await expect(admin.getByText('Corrida nocturna · Gimnasio')).toBeVisible()
  expect(await announced(admin)).toEqual({
    name: 'Corrida nocturna',
    event_date: null,
    place: 'Gimnasio',
  })

  await admin.getByRole('button', { name: 'Edit' }).click()
  await dialog.getByRole('button', { name: 'Remove' }).click()

  await expect(admin.getByText('Nothing announced')).toBeVisible()
  expect(await announced(admin)).toBeNull()
})

test('closing the form of an event drops what was typed', async ({ admin }) => {
  await admin.request.put('/api/announcement', {
    data: { name: 'Torneo', event_date: null, place: '' },
  })
  await admin.goto('/admin')
  await admin.getByRole('button', { name: 'Edit' }).click()
  const dialog = admin.getByRole('dialog')

  await dialog.getByLabel('Name').fill('Something else')
  await dialog.getByRole('button', { name: 'Close' }).click()
  await admin.getByRole('button', { name: 'Edit' }).click()

  await expect(dialog.getByLabel('Name')).toHaveValue('Torneo')
  expect((await announced(admin)).name).toBe('Torneo')
})
