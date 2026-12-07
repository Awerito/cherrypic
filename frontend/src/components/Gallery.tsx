import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ApiError } from '@/api/client'
import { getGallery, photoDownloadUrl, zipUrl } from '@/api/gallery'
import { ColourLamp } from '@/components/ColourLamp'
import { ColourRain } from '@/components/ColourRain'
import { ColourWave } from '@/components/ColourWave'
import { Lightbox } from '@/components/Lightbox'
import { PhotoGrid } from '@/components/PhotoGrid'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/format'
import type { Gallery as GalleryData } from '@/types/gallery'
import type { GalleryPhoto } from '@/types/photo'

interface GalleryProps {
  /** where the gallery comes from: "/s/<token>" */
  source: string
  /** shown instead of the gallery when the source has nothing to show */
  fallback: ReactNode
}

/**
 * Public view of a share link: browse its photos, pick among the free ones,
 * download them. On a monetized link the free ones are its samples, shown
 * apart from the rest, which come watermarked.
 */
export function Gallery({ source, fallback }: GalleryProps) {
  const [gallery, setGallery] = useState<GalleryData | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  // position of the photo open in the lightbox, null while it is closed
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  useEffect(() => {
    getGallery(source)
      .then(setGallery)
      .catch((error) => {
        if (!(error instanceof ApiError && error.status === 404)) throw error
        setUnavailable(true)
      })
  }, [source])

  if (unavailable) return <Page>{fallback}</Page>
  if (!gallery) return null

  function toggle(photoId: string) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (!next.delete(photoId)) next.add(photoId)
      return next
    })
  }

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

  function toggleAll() {
    setSelectedIds(allSelected ? new Set() : new Set(free.map(({ id }) => id)))
  }

  function handleDownload(event: FormEvent) {
    // several photos go on as a normal form post that answers with a ZIP,
    // a single one is fetched as the plain image file instead
    if (selectedIds.size !== 1) return
    event.preventDefault()
    const [photoId] = selectedIds
    location.assign(photoDownloadUrl(source, photoId))
  }

  const downloads = (
    <form
      method="post"
      action={zipUrl(source)}
      onSubmit={handleDownload}
      className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-base border-2 border-border bg-secondary-background p-3 shadow-shadow"
    >
      {[...selectedIds].map((photoId) => (
        <input key={photoId} type="hidden" name="ids" value={photoId} />
      ))}
      <Button type="button" variant="neutral" onClick={toggleAll}>
        {allSelected ? 'Clear selection' : 'Select all'}
      </Button>
      <Button type="submit" disabled={selectedIds.size === 0}>
        Download selected ({selectedIds.size})
      </Button>
      <span className="text-sm">
        Tick the photos you want, or click one to see it bigger
      </span>
    </form>
  )

  return (
    <Page>
      <header>
        <h1 className="text-3xl">{gallery.name}</h1>
        <p>
          {gallery.photos.length} photos
          {gallery.monetized &&
            free.length > 0 &&
            ` · ${plural(free.length, 'free sample')}`}
          {gallery.expires_at &&
            ` · available until ${new Date(gallery.expires_at).toLocaleString()}`}
        </p>
      </header>

      {gallery.monetized ? (
        <>
          {marked.length > 0 && (
            <Explained preview={marked[0]} sample={free[0]} photos={marked} />
          )}

          {free.length > 0 && (
            <section className="flex flex-col gap-4">
              <div>
                <h2 className="text-2xl">Free samples · {free.length}</h2>
                <p className="text-sm">
                  Full size, full colour, no mark. Yours to keep
                </p>
              </div>
              {downloads}
              <PhotoGrid
                photos={free}
                onOpen={setOpenIndex}
                selection={selection}
                frame={frame}
              />
            </section>
          )}

          {marked.length > 0 && (
            <section className="flex flex-col gap-4">
              <h2 className="text-2xl">
                {free.length > 0
                  ? `The album · ${marked.length} more`
                  : 'The album'}
              </h2>
              {/* a photo that is not free comes in black and white, with its
                  tint apart: the colour is shown over it, a little at a time */}
              <PhotoGrid
                photos={marked}
                // they come after the free ones in the enlarged view
                onOpen={(index) => setOpenIndex(free.length + index)}
                overlay={(photo) =>
                  photo.tint && <ColourRain tint={photo.tint} />
                }
              />
            </section>
          )}
        </>
      ) : (
        <>
          {downloads}
          <PhotoGrid
            photos={free}
            onOpen={setOpenIndex}
            selection={selection}
            frame={frame}
          />
        </>
      )}

      {openIndex !== null && (
        <Lightbox
          photos={photos}
          index={openIndex}
          onIndex={setOpenIndex}
          selection={photos[openIndex].free ? selection : undefined}
          // on a monetized link, what the file on screen is: a sample, or a
          // small preview of an original of this size
          caption={
            gallery.monetized
              ? (photo) =>
                  photo.free
                    ? 'free sample'
                    : `preview · original ${photo.width} × ${photo.height} px`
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

interface ExplainedProps {
  /** one of the watermarked photos, to show what a preview looks like */
  preview: GalleryPhoto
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
  const largest = photos.reduce((largest, photo) =>
    photo.width * photo.height > largest.width * largest.height
      ? photo
      : largest,
  )
  const example = 'w-36 shrink-0 rounded-base border-2 border-border'
  return (
    <section className="grid items-center gap-5 rounded-base border-2 border-border bg-secondary-background p-5 shadow-shadow md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      <figure className="flex items-center gap-4">
        <img src={preview.thumb_url} alt="" className={example} />
        <figcaption className="text-sm">
          <b className="block text-base">What you see here</b>A preview: small,
          black and white, watermarked. Its colour shows through as you look
        </figcaption>
      </figure>
      <span
        aria-hidden="true"
        className="hidden text-3xl font-heading md:block"
      >
        →
      </span>
      <figure className="flex items-center gap-4">
        {sample && <img src={sample.thumb_url} alt="" className={example} />}
        <figcaption className="text-sm">
          <b className="block text-base">What you get</b>
          The original: up to {largest.width} × {largest.height} px, in full
          colour, with no mark
        </figcaption>
      </figure>
    </section>
  )
}

/** Frame shared by the gallery and its fallback. */
function Page({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      {/* three quarters of the window on a wide screen, all of it on a narrow one */}
      <main className="mx-auto flex flex-col gap-6 p-6 lg:w-3/4">
        {children}
      </main>
    </div>
  )
}
