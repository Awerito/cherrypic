import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ApiError } from '@/api/client'
import { getGallery, photoDownloadUrl, zipUrl } from '@/api/gallery'
import { Lightbox } from '@/components/Lightbox'
import { PhotoGrid } from '@/components/PhotoGrid'
import { Button, buttonVariants } from '@/components/ui/button'
import type { Gallery as GalleryData } from '@/types/gallery'

interface GalleryProps {
  /** where the gallery comes from: "/home" or "/s/<token>" */
  source: string
  /** shown instead of the gallery when the source has nothing to show */
  fallback: ReactNode
}

/** Public view of a folder: browse the photos, pick some, download them. */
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

  const allSelected = selectedIds.size === gallery.photos.length

  function toggleAll() {
    setSelectedIds(
      allSelected ? new Set() : new Set(gallery!.photos.map(({ id }) => id)),
    )
  }

  function handleDownload(event: FormEvent) {
    // several photos go on as a normal form post that answers with a ZIP,
    // a single one is fetched as the plain image file instead
    if (selectedIds.size !== 1) return
    event.preventDefault()
    const [photoId] = selectedIds
    location.assign(photoDownloadUrl(source, photoId))
  }

  return (
    <Page>
      <header>
        <h1 className="text-3xl">{gallery.name}</h1>
        <p>
          {gallery.photos.length} photos
          {gallery.expires_at &&
            ` · available until ${new Date(gallery.expires_at).toLocaleString()}`}
        </p>
      </header>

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

      <PhotoGrid
        photos={gallery.photos}
        onOpen={setOpenIndex}
        selection={{ selectedIds, onToggle: toggle }}
      />

      {openIndex !== null && (
        <Lightbox
          photos={gallery.photos}
          index={openIndex}
          onIndex={setOpenIndex}
          actions={(photo) => (
            <>
              <Button variant="neutral" onClick={() => toggle(photo.id)}>
                {selectedIds.has(photo.id) ? 'Selected ✓' : 'Select'}
              </Button>
              <a
                href={photoDownloadUrl(source, photo.id)}
                className={buttonVariants()}
              >
                Download
              </a>
            </>
          )}
        />
      )}
    </Page>
  )
}

/** Frame shared by the gallery and its fallback. */
function Page({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
        {children}
      </main>
    </div>
  )
}
