import type { KeyboardEvent, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { Photo } from '@/types/photo'

interface LightboxProps {
  photos: Photo[]
  /** position of the photo on display */
  index: number
  /** asks to show another photo, or to close when given null */
  onIndex: (index: number | null) => void
  /** extra controls for the photo on display, shown in the bar */
  actions?: (photo: Photo) => ReactNode
}

/** Full-screen viewer that steps through the photos with buttons or arrow keys. */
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
      // controls, hit the backdrop or the gap around the content
      onClick={(event) => {
        if (event.target === event.currentTarget) onIndex(null)
      }}
      className="m-auto flex max-h-screen max-w-screen flex-col gap-3 bg-transparent p-4 backdrop:bg-overlay"
    >
      <img
        src={photo.preview_url}
        alt={photo.filename}
        // 8rem leaves room for the bar of controls below
        className="max-h-[calc(100vh-8rem)] min-h-0 rounded-base border-2 border-border object-contain"
      />
      <div className="flex items-center justify-between gap-3 rounded-base border-2 border-border bg-secondary-background p-2">
        <Button
          variant="neutral"
          disabled={previous === null}
          onClick={() => previous !== null && onIndex(previous)}
        >
          Previous
        </Button>
        <span className="truncate font-heading">
          {photo.filename} · {index + 1} / {photos.length}
        </span>
        <div className="flex gap-3">
          {actions?.(photo)}
          <Button
            variant="neutral"
            disabled={next === null}
            onClick={() => next !== null && onIndex(next)}
          >
            Next
          </Button>
          <Button onClick={() => onIndex(null)}>Close</Button>
        </div>
      </div>
    </dialog>
  )
}
