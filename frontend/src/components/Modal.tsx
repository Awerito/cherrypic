import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

/**
 * A window over the page, with its title. Esc closes it through onClose.
 * A question it asks is answered by its own buttons; a dismissible one, a
 * form, also closes with a × beside its title and with a click outside it.
 */
export function Modal({
  title,
  onClose,
  dismissible = false,
  children,
}: {
  title: ReactNode
  onClose: () => void
  dismissible?: boolean
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <dialog
      // a native modal dialog brings the backdrop, focus trap and Esc to close
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal()
      }}
      onClose={onClose}
      // the window is covered by its content: a click on the dialog itself
      // landed on the backdrop around it
      onClick={(event) =>
        dismissible && event.target === event.currentTarget && onClose()
      }
      // one width for every window, wide enough for a row of three fields
      className="m-auto w-full max-w-3xl rounded-base border-2 border-border bg-secondary-background shadow-shadow backdrop:bg-overlay"
    >
      <div className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-xl">{title}</h2>
          {dismissible && (
            <Button
              variant="neutral"
              size="icon-xs"
              aria-label={t('common.close')}
              onClick={onClose}
            >
              <X />
            </Button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  )
}
