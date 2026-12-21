import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { ApiError } from '@/api/client'
import { getGallery, photoDownloadUrl, zipUrl } from '@/api/gallery'
import { chip, Kind } from '@/components/AlbumCard'
import { CartButton, CartDrawer } from '@/components/Cart'
import { ColourLamp } from '@/components/ColourLamp'
import { ColourRain } from '@/components/ColourRain'
import { ColourWave } from '@/components/ColourWave'
import { CoverMosaic } from '@/components/CoverMosaic'
import { EventHead } from '@/components/EventCard'
import { Lightbox } from '@/components/Lightbox'
import { PhotoGrid } from '@/components/PhotoGrid'
import { TopBar } from '@/components/TopBar'
import { Button } from '@/components/ui/button'
import { formatDay } from '@/lib/format'
import { pesos } from '@/lib/pricing'
import { cn } from '@/lib/utils'
import type { Gallery as GalleryData } from '@/types/gallery'
import type { GalleryPhoto } from '@/types/photo'

/**
 * The rows of photos of a link, taller than in the admin: 240 px on a phone,
 * where that leaves one photo to a row, and 260 px from there up.
 */
const ROW = 'h-60 sm:h-65'

/**
 * Downloads photos of a link: a single one as the plain image file, several
 * as a ZIP, through a normal form post the backend answers with it.
 */
function download(token: string, photoIds: string[]) {
  if (photoIds.length === 1) {
    location.assign(photoDownloadUrl(token, photoIds[0]))
    return
  }
  const form = document.createElement('form')
  form.method = 'post'
  form.action = zipUrl(token)
  for (const photoId of photoIds) {
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = 'ids'
    input.value = photoId
    form.append(input)
  }
  document.body.append(form)
  form.submit()
  form.remove()
}

/**
 * Page behind a share link: its cover and basics on top, then its photos to
 * browse, pick among the free ones and download. On a monetized link the
 * free ones are its samples, shown apart from the rest, which come
 * watermarked.
 */
export function Share() {
  const { t } = useTranslation()
  const { token } = useParams() as { token: string }
  const [gallery, setGallery] = useState<GalleryData | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  // the watermarked photos the visitor means to buy
  const [cartIds, setCartIds] = useState<Set<string>>(new Set())
  const [cartOpen, setCartOpen] = useState(false)
  // position of the photo open in the lightbox, null while it is closed
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  useEffect(() => {
    getGallery(token)
      .then(setGallery)
      .catch((error) => {
        if (!(error instanceof ApiError && error.status === 404)) throw error
        setUnavailable(true)
      })
  }, [token])

  if (unavailable) {
    return (
      <Page>
        <h1 className="text-3xl">{t('link.gone')}</h1>
      </Page>
    )
  }
  if (!gallery) return null

  // flips a photo in or out of a set of them
  const flip = (photoId: string) => (current: Set<string>) => {
    const next = new Set(current)
    if (!next.delete(photoId)) next.add(photoId)
    return next
  }
  const toggle = (photoId: string) => setSelectedIds(flip(photoId))
  const toggleInCart = (photoId: string) => setCartIds(flip(photoId))

  // a screen with nothing to hover with has no pointer for the lamp to follow
  const hasMouse = !matchMedia('(hover: none)').matches
  const free = gallery.photos.filter((photo) => photo.free)
  const marked = gallery.photos.filter((photo) => !photo.free)
  // the order the enlarged view steps through: as the page lays them out
  const photos = [...free, ...marked]
  const allSelected = selectedIds.size === free.length
  // only free photos can be picked: the rest cannot be downloaded
  const selection = { selectedIds, onToggle: toggle }
  const frame = (photoId: string) =>
    selectedIds.has(photoId) ? ('picked' as const) : undefined
  // on a monetized link, the ticks of the watermarked photos fill the cart
  const cart = {
    selectedIds: cartIds,
    onToggle: toggleInCart,
    label: (filename: string) => t('link.put_in_cart', { filename }),
  }
  const inCart = (photoId: string) =>
    cartIds.has(photoId) ? ('picked' as const) : undefined
  const prices = gallery.prices

  function toggleAll() {
    setSelectedIds(allSelected ? new Set() : new Set(free.map(({ id }) => id)))
  }

  const downloads = (
    // under the top bar, which stays in view as well
    <div className="sticky top-20 z-10 flex flex-wrap items-center gap-3 rounded-base border-2 border-border bg-secondary-background p-3 shadow-shadow">
      <Button variant="neutral" onClick={toggleAll}>
        {allSelected ? t('link.clear_selection') : t('common.select_all')}
      </Button>
      <Button
        disabled={selectedIds.size === 0}
        onClick={() => download(token, [...selectedIds])}
      >
        {t('link.download_selected', { count: selectedIds.size })}
      </Button>
      <span className="text-sm">{t('link.how_to_pick')}</span>
    </div>
  )
  // the free photos, under what picks and downloads them
  const freePhotos = (
    <>
      {downloads}
      <PhotoGrid
        photos={free}
        onOpen={setOpenIndex}
        selection={selection}
        frame={frame}
        rowHeight={ROW}
      />
    </>
  )

  return (
    <Page
      bar={
        prices && (
          <CartButton
            prices={prices}
            count={cartIds.size}
            onOpen={() => setCartOpen(true)}
          />
        )
      }
    >
      <Head
        gallery={gallery}
        free={free}
        marked={marked}
        onDownloadFree={() =>
          download(
            token,
            free.map(({ id }) => id),
          )
        }
      />

      {gallery.monetized ? (
        <>
          {free.length > 0 && (
            <section className="flex flex-col gap-4">
              <div>
                <h2 className="text-2xl">
                  {t('link.samples_title', { count: free.length })}
                </h2>
                <p className="text-sm">{t('link.samples_text')}</p>
              </div>
              {freePhotos}
            </section>
          )}

          {marked.length > 0 && (
            <section className="flex flex-col gap-4">
              <div>
                <h2 className="text-2xl">
                  {free.length > 0
                    ? t('link.album_title_more', { count: marked.length })
                    : t('link.album_title')}
                </h2>
                {prices && (
                  <p className="text-sm">
                    {t('link.prices', {
                      price: pesos(prices.price_per_photo),
                      percent: prices.discount_percent,
                      from: prices.discount_from,
                    })}
                  </p>
                )}
              </div>
              <Button
                variant="neutral"
                className="self-start"
                onClick={() =>
                  setCartIds(
                    cartIds.size === marked.length
                      ? new Set()
                      : new Set(marked.map(({ id }) => id)),
                  )
                }
              >
                {cartIds.size === marked.length
                  ? t('link.take_all_out')
                  : t('link.put_all_in_cart', { count: marked.length })}
              </Button>
              {/* a photo that is not free comes in black and white, with its
                  tint apart: the colour is shown over it, a little at a time */}
              <PhotoGrid
                photos={marked}
                // they come after the free ones in the enlarged view
                onOpen={(index) => setOpenIndex(free.length + index)}
                overlay={(photo) =>
                  photo.tint && <ColourRain tint={photo.tint} />
                }
                selection={cart}
                frame={inCart}
                rowHeight={ROW}
              />
            </section>
          )}
        </>
      ) : (
        freePhotos
      )}

      {prices && cartOpen && (
        <CartDrawer
          token={token}
          prices={prices}
          photos={marked.filter(({ id }) => cartIds.has(id))}
          onRemove={toggleInCart}
          onEmpty={() => setCartIds(new Set())}
          onClose={() => setCartOpen(false)}
        />
      )}

      {openIndex !== null && (
        <Lightbox
          photos={photos}
          index={openIndex}
          onIndex={setOpenIndex}
          // a sample is picked to download, any other photo to buy
          selection={photos[openIndex].free ? selection : cart}
          // on a monetized link, what the file on screen is: a sample, or a
          // small preview of an original of this size
          caption={
            gallery.monetized
              ? (photo) =>
                  photo.free
                    ? t('link.caption_sample')
                    : t('link.caption_preview', {
                        width: photo.width,
                        height: photo.height,
                      })
              : undefined
          }
          overlay={(photo) =>
            photo.tint &&
            (hasMouse ? (
              <ColourLamp tint={photo.tint} />
            ) : (
              <ColourWave tint={photo.tint} />
            ))
          }
        />
      )}
    </Page>
  )
}

interface HeadProps {
  gallery: GalleryData
  /** the photos that can be downloaded */
  free: GalleryPhoto[]
  /** the watermarked photos of a monetized link */
  marked: GalleryPhoto[]
  onDownloadFree: () => void
}

/**
 * The top of the page of a link, as the latest event of the home page: its
 * basics and a button for every free photo beside its cover.
 */
function Head({ gallery, free, marked, onDownloadFree }: HeadProps) {
  const { t, i18n } = useTranslation()
  const photos = t('count.photos', { count: gallery.photos.length })
  const samples = t('count.free_samples', { count: free.length })
  const cover = gallery.photos.filter((photo) =>
    gallery.cover_ids.includes(photo.id),
  )
  const details = [
    gallery.event_date && formatDay(gallery.event_date),
    gallery.place,
  ].filter(Boolean)
  return (
    <>
      <EventHead
        card={
          <>
            <Kind album={gallery} className="self-start" />
            <h1 className="text-4xl leading-none break-words sm:text-5xl">
              {gallery.name}
            </h1>
            {details.length > 0 && <p>{details.join(' · ')}</p>}
            <p>
              {gallery.monetized
                ? `${photos} · ${samples}`
                : t('link.free_summary', { count: gallery.photos.length })}
              {gallery.expires_at &&
                ` · ${t('link.available_until', { date: new Date(gallery.expires_at).toLocaleString(i18n.resolvedLanguage) })}`}
            </p>
            {free.length > 0 && (
              <Button className="self-start" onClick={onDownloadFree}>
                {gallery.monetized
                  ? t('link.download_samples', { count: free.length })
                  : t('link.download_all', { count: free.length })}
              </Button>
            )}
          </>
        }
        cover={
          // hidden from screen readers: the same photos are listed below it
          <div
            aria-hidden="true"
            className="relative overflow-hidden rounded-base border-2 border-border shadow-shadow"
          >
            <CoverMosaic photos={cover} large />
            {gallery.monetized && free.length > 0 && (
              <span className={cn(chip, 'absolute top-2 right-2 bg-chart-4')}>
                {samples}
              </span>
            )}
          </div>
        }
      />
      {/* under the head and not in its card: in there it makes the card far
        taller than the cover beside it */}
      {marked.length > 0 && (
        <Explained
          // the sample itself watermarked, or with no sample any preview
          preview={gallery.marked_sample_url ?? marked[0].thumb_url}
          sample={free[0]}
          photos={marked}
        />
      )}
    </>
  )
}

interface ExplainedProps {
  /** a watermarked thumbnail, to show what a preview looks like */
  preview: string
  /** one of the free samples, to show what an original looks like, if any */
  sample?: GalleryPhoto
  /** the watermarked photos, to tell how large their originals get */
  photos: GalleryPhoto[]
}

/**
 * Tells a visitor of a monetized link that what they see is not what they
 * get: the previews are small and marked, the originals are neither.
 */
function Explained({ preview, sample, photos }: ExplainedProps) {
  const { t } = useTranslation()
  const largest = photos.reduce((largest, photo) =>
    photo.width * photo.height > largest.width * largest.height
      ? photo
      : largest,
  )
  const example = 'w-28 shrink-0 rounded-base border-2 border-border'
  return (
    // a band of its own: one over the other on a phone, side by side from md
    <section className="flex flex-col gap-2 rounded-base border-2 border-border bg-secondary-background px-7 py-5 shadow-shadow md:flex-row md:items-center md:gap-6">
      <figure className="flex min-w-0 flex-1 items-center gap-4">
        <img src={preview} alt="" className={example} />
        <figcaption className="text-sm">
          <b className="block text-base">{t('link.seen_title')}</b>
          {t('link.seen_text')}
        </figcaption>
      </figure>
      <span
        aria-hidden="true"
        className="w-28 text-center text-2xl font-heading md:w-auto"
      >
        {/* the arrow points from the one to the other, wherever that is */}
        <span className="md:hidden">↓</span>
        <span className="hidden md:inline">→</span>
      </span>
      <figure className="flex min-w-0 flex-1 items-center gap-4">
        {sample && <img src={sample.thumb_url} alt="" className={example} />}
        <figcaption className="text-sm">
          <b className="block text-base">{t('link.got_title')}</b>
          {t('link.got_text', {
            width: largest.width,
            height: largest.height,
          })}
        </figcaption>
      </figure>
    </section>
  )
}

/**
 * Frame shared by the photos of a link and the notice of a link that is gone.
 * bar is what goes at the right of the top bar.
 */
function Page({ children, bar }: { children: ReactNode; bar?: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <TopBar>{bar}</TopBar>
      {/* three quarters of the window on a wide screen, all of it on a narrow one */}
      <main className="mx-auto flex flex-col gap-8 p-6 lg:w-3/4">
        {children}
      </main>
    </div>
  )
}
