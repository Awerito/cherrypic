import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

interface ConfirmDialogProps {
  title: string
  /** explains what is about to be lost */
  children: ReactNode
  /** text of the button that goes ahead, e.g. "Delete folder" */
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

/** Modal that asks before an action that cannot be undone. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <dialog
      // a native modal dialog brings the backdrop, focus trap and Esc to cancel
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal()
      }}
      onClose={onCancel}
      className="m-auto flex max-w-md flex-col gap-4 rounded-base border-2 border-border bg-secondary-background p-6 shadow-shadow backdrop:bg-overlay"
    >
      <h2 className="text-xl">{title}</h2>
      <div>{children}</div>
      <div className="flex justify-end gap-3">
        {/* focus starts on the safe choice */}
        <Button variant="neutral" autoFocus onClick={onCancel}>
          Cancel
        </Button>
        <Button className="bg-red-500 text-white" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
