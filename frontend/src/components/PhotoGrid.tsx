import type { Photo } from '@/types/photo'

interface PhotoGridProps {
  photos: Photo[]
  /** called with the position of the photo that was clicked */
  onOpen: (index: number) => void
}

/**
 * Rows of thumbnails that all share one height.
 *
 * Each cell takes the aspect ratio of its photo and then grows to fill the
 * row, so photos are shown whole apart from a sliver cropped by the stretch.
 */
export function PhotoGrid({ photos, onOpen }: PhotoGridProps) {
  return (
    // the ::after element soaks up the free space of the last row, which
    // would otherwise stretch its few photos across the full width
    <ul className="flex flex-wrap gap-2 after:grow-[10] after:content-['']">
      {photos.map((photo, index) => (
        <li
          key={photo.id}
          className="h-48 grow"
          style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
        >
          <button
            type="button"
            onClick={() => onOpen(index)}
            className="size-full cursor-zoom-in overflow-hidden rounded-base border-2 border-border"
          >
            <img
              src={photo.thumb_url}
              alt={photo.filename}
              title={photo.filename}
              loading="lazy"
              className="size-full object-cover"
            />
          </button>
        </li>
      ))}
    </ul>
  )
}
