import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * A window over the page, with its title and a × to close it. Esc closes it
 * too: both go through onClose.
 */
export function Modal({
  title,
  onClose,
  className,
  children,
}: {
  title: ReactNode
  onClose: () => void
  /** its width */
  className: string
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
          <Button
            variant="neutral"
            size="icon-xs"
            aria-label="Close"
            onClick={onClose}
          >
            <X />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
