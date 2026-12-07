import type { ReactNode } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import type { Photo } from '@/types/photo'

interface PhotoGridProps<P extends Photo> {
  photos: P[]
  /** called with the position of the photo that was clicked */
  onOpen: (index: number) => void
  /** when given, every photo gets a checkbox to pick it */
  selection?: {
    selectedIds: Set<string>
    onToggle: (photoId: string) => void
  }
  /** when given, the photos it accepts get a yellow frame and the rest fade */
  isHighlighted?: (photoId: string) => boolean
  /** when given, what it returns is laid over the thumbnail of each photo */
  overlay?: (photo: P) => ReactNode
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
  isHighlighted,
  overlay,
}: PhotoGridProps<P>) {
  return (
    // the ::after element soaks up the free space of the last row, which
    // would otherwise stretch its few photos across the full width
    <ul className="flex flex-wrap gap-2 after:grow-[10] after:content-['']">
      {photos.map((photo, index) => {
        const selected = selection?.selectedIds.has(photo.id) ?? false
        return (
          <li
            key={photo.id}
            className={cn(
              'relative h-48 grow transition-opacity',
              // while photos are being pointed out, the rest step back
              isHighlighted && !isHighlighted(photo.id) && 'opacity-30',
            )}
            style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
          >
            <button
              type="button"
              onClick={() => onOpen(index)}
              className={cn(
                'relative size-full cursor-zoom-in overflow-hidden rounded-base border-2 border-border',
                selected && 'outline-4 outline-main',
                isHighlighted?.(photo.id) && 'outline-4 outline-chart-3',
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
                aria-label={`Select ${photo.filename}`}
                checked={selected}
                onCheckedChange={() => selection.onToggle(photo.id)}
                className="absolute top-2 left-2 size-7 cursor-pointer bg-secondary-background"
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}
