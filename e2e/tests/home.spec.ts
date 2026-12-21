import {
  EXTRA,
  expect,
  LARGE,
  PHOTOS,
  shareLink,
  storePhoto,
  test,
} from './fixtures'

const ON_HOME = { on_home: true }
const ON_TOP = { on_home: true, on_top: true }

// the day the page is told it is, at noon: read from the real clock, a test
// run across midnight would have one day and the page another
const TODAY = new Date(2026, 11, 12, 12)

/** A day so many days from TODAY, as YYYY-MM-DD in local time. */
function daysFromNow(days: number): string {
  const day = new Date(TODAY)
  day.setDate(day.getDate() + days)
  const pad = (number: number) => String(number).padStart(2, '0')
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

test('the home page is bare until something is put on it', async ({
  admin,
  summer,
  visitor,
}) => {
  // a link that was not put on the home page changes nothing there
  await shareLink(admin, summer)

  await visitor.goto('/')

  await expect(visitor.getByRole('link', { name: 'cherrypic' })).toBeVisible()
  await expect(visitor.getByRole('img')).toHaveCount(0)
  // the bar on top is all there is to follow
  await expect(visitor.getByRole('link')).toHaveCount(1)
})

test('a link put on the home page is an album anyone opens from there', async ({
  admin,
  summer,
  visitor,
}) => {
  const link = await shareLink(admin, summer, ON_HOME)

  await visitor.goto('/')

  await expect(visitor.getByRole('heading', { name: 'Albums' })).toBeVisible()
  const album = visitor.getByRole('link', { name: /summer/ })
  await expect(album).toContainText('3 photos')
  await expect(album).toContainText('Free')
  for (const name of PHOTOS) {
    await expect(album.getByRole('img', { name })).toBeVisible()
  }

  await album.click()

  await expect(visitor).toHaveURL(new RegExp(`${link}$`))
  await expect(visitor.getByRole('heading', { name: 'summer' })).toBeVisible()
})

test('the link on top is the latest event, with the rest under it', async ({
  admin,
  summer,
  visitor,
}) => {
  await shareLink(admin, summer, { ...ON_HOME, title: 'Asado' })
  const latest = await shareLink(admin, summer, {
    ...ON_TOP,
    title: 'Final sub 15',
    event_date: '2026-12-12',
    place: 'Gimnasio Municipal',
  })

  await visitor.goto('/')

  await expect(visitor.getByText('Latest event')).toBeVisible()
  await expect(
    visitor.getByRole('heading', { name: 'Final sub 15' }),
  ).toBeVisible()
  await expect(
    visitor.getByText('Dec 12, 2026 · Gimnasio Municipal'),
  ).toBeVisible()
  await expect(
    visitor.getByRole('heading', { name: 'More albums' }),
  ).toBeVisible()
  await expect(visitor.getByRole('link', { name: /Asado/ })).toBeVisible()

  await visitor.getByRole('link', { name: 'See the album' }).click()

  await expect(visitor).toHaveURL(new RegExp(`${latest}$`))
})

test('a monetized album shows its free samples clean and says how many', async ({
  admin,
  summer,
  visitor,
}) => {
  await shareLink(admin, summer, {
    ...ON_TOP,
    monetized: true,
    cover_ids: [summer.photoIds['b.jpg']],
  })

  await visitor.goto('/')

  await expect(visitor.getByText('Monetized')).toBeVisible()
  await expect(visitor.getByText('1 free sample')).toBeVisible()
  // its cover is the sample alone, as the photo is
  const cover = visitor.getByRole('link', { name: 'See summer' })
  await expect(cover.getByRole('img', { name: 'b.jpg' })).toHaveAttribute(
    'src',
    /\/preview\.webp/,
  )
  await expect(cover.getByRole('img')).toHaveCount(1)
})

test('a monetized album with no samples shows only watermarked photos', async ({
  admin,
  summer,
  visitor,
}) => {
  await shareLink(admin, summer, { ...ON_HOME, monetized: true })

  await visitor.goto('/')

  const album = visitor.getByRole('link', { name: /summer/ })
  await expect(album).toContainText('Monetized')
  for (const name of PHOTOS) {
    await expect(album.getByRole('img', { name })).toHaveAttribute(
      'src',
      /protected-thumb\.webp/,
    )
  }
})

// A turn comes after a wait drawn by chance. With every draw at 0.5, the
// first turn is due 1.25 s in, and the next one 2.5 s later.
test.describe('with every draw at 0.5', () => {
  test.use({ draw: 0.5 })

  test('a cover with more than four photos lets them take turns', async ({
    admin,
    summer,
    visitor,
  }) => {
    // five photos: a.jpg to d.jpg come first by name, wide.jpg waits its turn
    await storePhoto(admin, summer, EXTRA)
    await storePhoto(admin, summer, LARGE)
    await shareLink(admin, summer, {
      ...ON_HOME,
      cover_ids: Object.values(summer.photoIds),
    })
    // the test holds the clock of the page: no time passes until it says so
    await visitor.clock.install({ time: TODAY })
    await visitor.clock.pauseAt(new Date(TODAY.getTime() + 60_000))

    await visitor.goto('/')

    const album = visitor.getByRole('link', { name: /summer/ })
    await expect(album.getByRole('img', { name: 'a.jpg' })).toBeVisible()
    await expect(album.getByRole('img', { name: 'wide.jpg' })).toHaveCount(0)

    // two seconds later, the one that waited has had its turn
    await visitor.clock.runFor(2000)
    await expect(album.getByRole('img', { name: 'wide.jpg' })).toBeVisible()
    // in the place of another: four at a time. The photo under one that is
    // fading in has no name, and is not counted
    await expect(album.getByRole('img')).toHaveCount(4)
  })
})

test('an announced event is told on top of the home page', async ({
  admin,
  visitor,
}) => {
  await admin.request.put('/api/announcement', {
    data: {
      name: 'Torneo de tenis de mesa',
      event_date: daysFromNow(5),
      place: 'Gimnasio Municipal',
    },
  })

  await visitor.clock.setFixedTime(TODAY)
  await visitor.goto('/')

  await expect(visitor.getByText('Coming soon')).toBeVisible()
  await expect(
    visitor.getByRole('heading', { name: 'Torneo de tenis de mesa' }),
  ).toBeVisible()
  await expect(visitor.getByText(/· Gimnasio Municipal$/)).toBeVisible()
  await expect(visitor.getByText('in 5 days')).toBeVisible()
})

test('the announcement follows the day of its event', async ({
  admin,
  visitor,
}) => {
  const announce = (event_date: string | null) =>
    admin.request.put('/api/announcement', {
      data: { name: 'Torneo', event_date },
    })

  await announce(daysFromNow(0))
  await visitor.clock.setFixedTime(TODAY)
  await visitor.goto('/')
  await expect(visitor.getByText('Today')).toBeVisible()
  await expect(visitor.getByText('shooting now')).toBeVisible()

  await announce(daysFromNow(-2))
  await visitor.reload()
  await expect(visitor.getByText('Photos soon')).toBeVisible()
  await expect(visitor.getByText('on the way')).toBeVisible()
})
