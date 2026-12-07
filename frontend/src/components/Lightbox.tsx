import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import type { Photo } from '@/types/photo'

interface LightboxProps {
  photos: Photo[]
  /** position of the photo on display */
  index: number
  /** asks to show another photo, or to close when given null */
  onIndex: (index: number | null) => void
  /** when given, the photo on display gets a checkbox to pick it */
  selection?: {
    selectedIds: Set<string>
    onToggle: (photoId: string) => void
  }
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
export function Lightbox({ photos, index, onIndex, selection }: LightboxProps) {
  const photo = photos[index]
  const selected = selection?.selectedIds.has(photo.id) ?? false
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

        {selection && (
          <Checkbox
            aria-label={`Select ${photo.filename}`}
            checked={selected}
            onCheckedChange={() => selection.onToggle(photo.id)}
            className={cn(
              'absolute top-3 left-3 size-9 cursor-pointer bg-secondary-background',
              // a ticked box stays in view: it is the state of the photo
              !selected && revealed,
            )}
          />
        )}

        <Button
          variant="neutral"
          size="icon"
          aria-label="Close"
          onClick={() => onIndex(null)}
          className={`absolute top-3 right-3 ${revealed}`}
        >
          <X />
        </Button>

        {/* each arrow sits in a wrapper that does the vertical centring: the
            button moves itself on hover, which would undo a transform of
            its own */}
        {previous !== null && (
          <span
            className={`absolute top-1/2 left-3 -translate-y-1/2 ${revealed}`}
          >
            <Button
              variant="neutral"
              size="icon"
              aria-label="Previous photo"
              onClick={() => onIndex(previous)}
            >
              <ChevronLeft />
            </Button>
          </span>
        )}
        {next !== null && (
          <span
            className={`absolute top-1/2 right-3 -translate-y-1/2 ${revealed}`}
          >
            <Button
              variant="neutral"
              size="icon"
              aria-label="Next photo"
              onClick={() => onIndex(next)}
            >
              <ChevronRight />
            </Button>
          </span>
        )}

        <figcaption
          className={`absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-base border-2 border-border bg-secondary-background px-2 py-1 text-sm font-heading ${revealed}`}
        >
          {photo.filename} · {index + 1} / {photos.length}
        </figcaption>
      </figure>
    </dialog>
  )
}
