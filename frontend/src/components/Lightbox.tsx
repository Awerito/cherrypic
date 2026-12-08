import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Fragment, type KeyboardEvent, type ReactNode } from 'react'
import { tickLabel, type Selection } from '@/components/PhotoGrid'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import type { Photo } from '@/types/photo'

interface LightboxProps<P extends Photo> {
  photos: P[]
  /** position of the photo on display */
  index: number
  /** asks to show another photo, or to close when given null */
  onIndex: (index: number | null) => void
  /** when given, the photo on display gets a checkbox to pick it */
  selection?: Selection
  /** when given, what it returns is laid over the photo on display */
  overlay?: (photo: P) => ReactNode
  /** when given, what it returns is added to the line under the photo */
  caption?: (photo: P) => string
}

/**
 * Controls stay out of the way of the photo: they show while the mouse is
 * over it, while one of them has keyboard focus, and always on screens
 * without a mouse, where there is no hover to reveal them.
 */
const revealed =
  'opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 has-focus-visible:opacity-100 [@media(hover:none)]:opacity-100'

/** longest side, in pixels, a photo is enlarged to at most */
const LARGEST = 1600

/** Width at which a photo is shown when the window leaves room for it. */
function shownWidth(photo: Photo): number {
  const longest = Math.max(photo.width, photo.height)
  // never beyond the size of the original
  return Math.round(photo.width * Math.min(1, LARGEST / longest))
}

/**
 * Full-screen viewer that steps through the photos with the arrows at its
 * sides or the arrow keys, and closes with the X, Escape or a click outside.
 */
export function Lightbox<P extends Photo>({
  photos,
  index,
  onIndex,
  selection,
  overlay,
  caption,
}: LightboxProps<P>) {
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
          className="rounded-base border-2 border-border"
          style={{
            aspectRatio: `${photo.width} / ${photo.height}`,
            // as wide as the photo may be shown, whatever the size of the
            // file that carries it: a small file is stretched to fit. The
            // smallest of: the window across, the window down turned into a
            // width, and the photo itself. 2rem is the padding of the dialog
            width: `min(100vw - 2rem, (100vh - 2rem) * ${photo.width / photo.height}, ${shownWidth(photo)}px)`,
          }}
        />
        {/* keyed by photo: stepping to another one starts it afresh */}
        {overlay && <Fragment key={photo.id}>{overlay(photo)}</Fragment>}

        {selection && (
          <Checkbox
            aria-label={tickLabel(selection, photo.filename)}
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
          {caption && ` · ${caption(photo)}`}
        </figcaption>
      </figure>
    </dialog>
  )
}
