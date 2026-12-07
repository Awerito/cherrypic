import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const announced = async (admin: Page) =>
  (await admin.request.get('/api/announcement')).json()

test('an event is announced from the folder list', async ({ admin }) => {
  await admin.goto('/admin')
  const announce = admin.getByRole('button', { name: 'Announce' })
  // an event needs a name
  await expect(announce).toBeDisabled()

  await admin.getByLabel('Name').fill('Torneo de tenis de mesa')
  await admin.getByLabel('Date').fill('2026-12-12')
  await admin.getByLabel('Place').fill('Gimnasio Municipal')
  await announce.click()

  // it is kept: the form now saves changes to it and can take it down
  await expect(admin.getByRole('button', { name: 'Remove' })).toBeVisible()
  await expect(admin.getByRole('button', { name: 'Save' })).toBeDisabled()
  expect(await announced(admin)).toEqual({
    name: 'Torneo de tenis de mesa',
    event_date: '2026-12-12',
    place: 'Gimnasio Municipal',
  })
  // and it is still there the next time the page is opened
  await admin.reload()
  await expect(admin.getByLabel('Name')).toHaveValue('Torneo de tenis de mesa')
  await expect(admin.getByLabel('Date')).toHaveValue('2026-12-12')
})

test('an announced event is changed and taken down', async ({ admin }) => {
  await admin.request.put('/api/announcement', {
    data: { name: 'Torneo', event_date: '2026-12-12', place: 'Gimnasio' },
  })
  await admin.goto('/admin')
  await expect(admin.getByLabel('Name')).toHaveValue('Torneo')

  await admin.getByLabel('Name').fill('Corrida nocturna')
  await admin.getByLabel('Date').fill('')
  await admin.getByRole('button', { name: 'Save' }).click()

  await expect(admin.getByRole('button', { name: 'Save' })).toBeDisabled()
  expect(await announced(admin)).toEqual({
    name: 'Corrida nocturna',
    event_date: null,
    place: 'Gimnasio',
  })

  await admin.getByRole('button', { name: 'Remove' }).click()

  await expect(admin.getByRole('button', { name: 'Announce' })).toBeVisible()
  await expect(admin.getByLabel('Name')).toHaveValue('')
  expect(await announced(admin)).toBeNull()
})
