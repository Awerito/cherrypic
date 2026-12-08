import { useEffect, useRef, useState } from 'react'
import { firstRowCount, PLACES, placeFor, sharesOneRow } from '@/lib/mosaic'
import { cn } from '@/lib/utils'
import type { CoverPhoto } from '@/types/folder'

/**
 * A photo of a cover: a preview too where the cover is shown large, and its
 * name where a visitor sees it
 */
type MosaicPhoto = CoverPhoto & { preview_url?: string; filename?: string }

/** a cover changes one of its photos every this long on average, in milliseconds */
const EVERY = 2500

/** One of the spots of a cover. */
interface Place {
  /** its shape, that of the first photo it held: it never changes */
  ratio: number
  photo: MosaicPhoto
  /** the photo it held before, kept under the new one while that fades in */
  leaving: MosaicPhoto | null
}

const ratioOf = (photo: MosaicPhoto) => photo.width / photo.height
const below = (count: number) => Math.floor(Math.random() * count)

interface CoverMosaicProps {
  /** the photos that stand for an album */
  photos: MosaicPhoto[]
  /**
   * True where the cover is shown large: the previews of its photos are
   * used instead of their thumbnails.
   */
  large?: boolean
}

/**
 * The cover of an album: the mosaic of the folder cards of the admin, with
 * up to four photos in rows of one height, each in its own proportions.
 * With more photos than that, the rest take turns: every little while one
 * fades into the place whose shape is closest to its own.
 */
export function CoverMosaic({ photos, large = false }: CoverMosaicProps) {
  const [places, setPlaces] = useState<Place[]>(() =>
    photos
      .slice(0, PLACES)
      .map((photo) => ({ ratio: ratioOf(photo), photo, leaving: null })),
  )
  // the places as last set, for the timer, which outlives every drawing
  const shown = useRef(places)
  // the photos waiting their turn
  const waiting = useRef(photos.slice(PLACES))

  function show(next: Place[]) {
    shown.current = next
    setPlaces(next)
  }

  useEffect(() => {
    if (waiting.current.length === 0) return
    // nothing moves for someone who asked their system for less motion
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer: number
    function change() {
      const [entering] = waiting.current.splice(
        below(waiting.current.length),
        1,
      )
      const ratios = shown.current.map(({ ratio }) => ratio)
      const at = placeFor(ratios, ratioOf(entering), below)
      // the photo that steps out waits for another turn
      waiting.current.push(shown.current[at].photo)
      show(
        shown.current.map((place, index) =>
          index === at
            ? { ...place, photo: entering, leaving: place.photo }
            : place,
        ),
      )
      // from half to one and a half times the average, so covers do not tick
      timer = window.setTimeout(change, EVERY * (0.5 + Math.random()))
    }
    timer = window.setTimeout(change, EVERY * Math.random())
    return () => clearTimeout(timer)
  }, [])

  const ratios = places.map(({ ratio }) => ratio)
  // positions of the places in each row: all of them, or split in two
  const indexes = places.map((_, index) => index)
  const split = sharesOneRow(ratios) ? places.length : firstRowCount(ratios)
  const rows = [indexes.slice(0, split), indexes.slice(split)].filter(
    (row) => row.length > 0,
  )
  const source = (photo: MosaicPhoto) =>
    large && photo.preview_url ? photo.preview_url : photo.thumb_url

  return (
    // sizes inside are in cqw, hundredths of the width of this box: two rows
    // of 28.4 with a 2px gap, the proportions of the folder card of the admin
    <div className="@container">
      <div className="flex h-[calc(56.8cqw+2px)] flex-col gap-0.5 overflow-hidden bg-border">
        {rows.map((row) => (
          <ul key={row[0]} className="flex min-h-0 grow gap-0.5">
            {row.map((index) => {
              const place = places[index]
              return (
                <li
                  // a place is one spot of the cover, whatever photo it holds
                  key={index}
                  // the photos of a row give up or take width to fill it together
                  className="relative h-full min-w-0 grow"
                  style={{ aspectRatio: place.ratio }}
                >
                  {place.leaving && (
                    <img
                      key={place.leaving.id}
                      src={source(place.leaving)}
                      alt=""
                      className="absolute inset-0 size-full object-cover"
                    />
                  )}
                  <img
                    key={place.photo.id}
                    src={source(place.photo)}
                    alt={place.photo.filename ?? ''}
                    className={cn(
                      'absolute inset-0 size-full object-cover',
                      place.leaving && 'animate-cover-in',
                    )}
                    // once it has faded in, the photo under it is gone
                    onAnimationEnd={() =>
                      show(
                        shown.current.map((other, at) =>
                          at === index ? { ...other, leaving: null } : other,
                        ),
                      )
                    }
                  />
                </li>
              )
            })}
          </ul>
        ))}
      </div>
    </div>
  )
}
