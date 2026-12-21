import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/Modal'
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
  const { t } = useTranslation()
  return (
    <Modal title={title} onClose={onCancel}>
      <div>{children}</div>
      <div className="flex justify-end gap-3">
        {/* focus starts on the safe choice */}
        <Button variant="neutral" autoFocus onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
