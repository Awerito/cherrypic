import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { KeyboardEvent, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { Photo } from '@/types/photo'

interface LightboxProps {
  photos: Photo[]
  /** position of the photo on display */
  index: number
  /** asks to show another photo, or to close when given null */
  onIndex: (index: number | null) => void
  /** extra controls for the photo on display, shown over its bottom edge */
  actions?: (photo: Photo) => ReactNode
}

/**
 * Controls stay out of the way of the photo: they show while the mouse is
 * over it, while one of them has keyboard focus, and always on screens
 * without a mouse, where there is no hover to reveal them.
 */
const revealed =
  'opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 has-focus-visible:opacity-100 [@media(hover:none)]:opacity-100'

/**
 * Full-screen viewer that steps through the photos with the arrows at its
 * sides or the arrow keys, and closes with the X, Escape or a click outside.
 */
export function Lightbox({ photos, index, onIndex, actions }: LightboxProps) {
  const photo = photos[index]
  const previous = index > 0 ? index - 1 : null
  const next = index < photos.length - 1 ? index + 1 : null

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft' && previous !== null) onIndex(previous)
    if (event.key === 'ArrowRight' && next !== null) onIndex(next)
  }

  return (
    <dialog
      // a native modal dialog brings the backdrop, focus trap and Esc to close
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal()
      }}
      onClose={() => onIndex(null)}
      onKeyDown={handleKeyDown}
      // a click that lands on the dialog itself, not on the photo or the
      // controls, hit the backdrop or the gap around the photo
      onClick={(event) => {
        if (event.target === event.currentTarget) onIndex(null)
      }}
      className="m-auto max-h-screen max-w-screen overflow-visible bg-transparent p-4 backdrop:bg-overlay"
    >
      <figure className="group relative">
        <img
          src={photo.preview_url}
          alt={photo.filename}
          // 2rem: the padding of the dialog above and below
          className="max-h-[calc(100vh-2rem)] rounded-base border-2 border-border object-contain"
        />

        <Button
          variant="neutral"
          size="icon"
          aria-label="Close"
          onClick={() => onIndex(null)}
          className={`absolute top-3 right-3 ${revealed}`}
        >
          <X />
        </Button>

        {previous !== null && (
          <Button
            variant="neutral"
            size="icon"
            aria-label="Previous photo"
            onClick={() => onIndex(previous)}
            className={`absolute top-1/2 left-3 -translate-y-1/2 ${revealed}`}
          >
            <ChevronLeft />
          </Button>
        )}
        {next !== null && (
          <Button
            variant="neutral"
            size="icon"
            aria-label="Next photo"
            onClick={() => onIndex(next)}
            className={`absolute top-1/2 right-3 -translate-y-1/2 ${revealed}`}
          >
            <ChevronRight />
          </Button>
        )}

        <figcaption
          className={`absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-3 ${revealed}`}
        >
          <span className="truncate rounded-base border-2 border-border bg-secondary-background px-2 py-1 text-sm font-heading">
            {photo.filename} · {index + 1} / {photos.length}
          </span>
          {actions && <span className="flex gap-3">{actions(photo)}</span>}
        </figcaption>
      </figure>
    </dialog>
  )
}
