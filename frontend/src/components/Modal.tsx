import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * A window over the page, with its title. Esc closes it through onClose.
 * A question it asks is answered by its own buttons; a form it holds has
 * a CloseButton beside the title instead.
 */
export function Modal({
  title,
  onClose,
  className,
  corner,
  children,
}: {
  title: ReactNode
  onClose: () => void
  /** its width */
  className: string
  /** beside the title, on the right */
  corner?: ReactNode
  children: ReactNode
}) {
  return (
    <dialog
      // a native modal dialog brings the backdrop, focus trap and Esc to close
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal()
      }}
      onClose={onClose}
      className={cn(
        'm-auto w-full rounded-base border-2 border-border bg-secondary-background p-6 shadow-shadow backdrop:bg-overlay',
        className,
      )}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-xl">{title}</h2>
          {corner}
        </div>
        {children}
      </div>
    </dialog>
  )
}

/** The × that closes a Modal. */
export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="neutral"
      size="icon-xs"
      aria-label="Close"
      onClick={onClick}
    >
      <X />
    </Button>
  )
}
