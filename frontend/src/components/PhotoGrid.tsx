import type { TFunction } from 'i18next'
import { useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Checkbox } from '@/components/ui/checkbox'
import { rangeToToggle } from '@/lib/selection'
import { cn } from '@/lib/utils'
import type { Photo } from '@/types/photo'

/** the frame around a photo: blue for a picked one, yellow for one pointed out */
const FRAMES = {
  picked: 'outline-4 outline-main',
  pointed: 'outline-4 outline-chart-3',
}

/** What the ticks of a set of photos pick, and how each tick is named. */
export interface Selection {
  selectedIds: Set<string>
  onToggle: (photoId: string) => void
  /** what a tick does to a photo, read aloud: "Select a.jpg" when not given */
  label?: (filename: string) => string
}

/** the name of the tick of a photo */
export const tickLabel = (
  selection: Selection,
  filename: string,
  t: TFunction,
) => selection.label?.(filename) ?? t('viewer.select', { filename })

export interface PhotoGridProps<P extends Photo> {
  photos: P[]
  /** called with the position of the photo that was clicked */
  onOpen: (index: number) => void
  /** when given, every photo gets a checkbox to pick it */
  selection?: Selection
  /** when given, tells the frame a photo gets, if any */
  frame?: (photoId: string) => keyof typeof FRAMES | undefined
  /** when given, the photos it accepts step back */
  isDimmed?: (photoId: string) => boolean
  /** when given, what it returns is laid over the thumbnail of each photo */
  overlay?: (photo: P) => ReactNode
  /**
   * When given, what it returns sits on the top right corner of each photo,
   * apart from the click that opens the photo.
   */
  corner?: (photo: P) => ReactNode
  /** the height every row shares, as a class */
  rowHeight?: string
}

/**
 * Rows of thumbnails that all share one height.
 *
 * Each cell takes the aspect ratio of its photo and then grows to fill the
 * row, so photos are shown whole apart from a sliver cropped by the stretch.
 */
export function PhotoGrid<P extends Photo>({
  photos,
  onOpen,
  selection,
  frame,
  isDimmed,
  overlay,
  corner,
  rowHeight = 'h-48',
}: PhotoGridProps<P>) {
  const { t } = useTranslation()
  // the position ticked last, where a shift-click's range starts
  const lastTicked = useRef<number | null>(null)
  // whether shift was held as the tick being made was pressed
  const shifted = useRef(false)

  function tick(index: number) {
    if (!selection) return
    const from = shifted.current ? lastTicked.current : null
    const toggled =
      from === null
        ? [photos[index].id]
        : rangeToToggle(
            photos.map(({ id }) => id),
            selection.selectedIds,
            from,
            index,
          )
    toggled.forEach(selection.onToggle)
    lastTicked.current = index
  }

  return (
    // the ::after element soaks up the free space of the last row, which
    // would otherwise stretch its few photos across the full width
    <ul className="flex flex-wrap gap-2 after:grow-[10] after:content-['']">
      {photos.map((photo, index) => {
        const framed = frame?.(photo.id)
        const cornered = corner?.(photo)
        return (
          <li
            key={photo.id}
            className={cn(
              // max-w-full: a photo wider than the screen at this height is
              // cut to it, not left hanging out of the page
              'relative max-w-full grow transition-opacity',
              rowHeight,
              isDimmed?.(photo.id) && 'opacity-30',
            )}
            style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
          >
            <button
              type="button"
              onClick={() => onOpen(index)}
              className={cn(
                'relative size-full cursor-zoom-in overflow-hidden rounded-base border-2 border-border',
                framed && FRAMES[framed],
              )}
            >
              <img
                src={photo.thumb_url}
                alt={photo.filename}
                title={photo.filename}
                loading="lazy"
                className="size-full object-cover"
              />
              {overlay?.(photo)}
            </button>
            {selection && (
              <Checkbox
                aria-label={tickLabel(selection, photo.filename, t)}
                checked={selection.selectedIds.has(photo.id)}
                // shift is read as the press starts: the change comes after
                onPointerDown={(event) => (shifted.current = event.shiftKey)}
                onKeyDown={(event) => (shifted.current = event.shiftKey)}
                onCheckedChange={() => tick(index)}
                className="absolute top-2 left-2 size-7 cursor-pointer bg-secondary-background"
              />
            )}
            {cornered && (
              <span className="absolute top-2 right-2">{cornered}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
