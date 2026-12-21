import { useTranslation } from 'react-i18next'
import { isRunning, type Upload } from '@/hooks/useUploads'
import { cn } from '@/lib/utils'

/**
 * Thin line along the bottom edge of its positioned parent that fills as
 * photos upload, and fades away once the upload is done.
 */
export function UploadLine({ upload }: { upload: Upload }) {
  const { t } = useTranslation()
  const done = upload.uploaded + upload.failed
  return (
    <div
      role="progressbar"
      aria-label={t('admin.upload_progress')}
      aria-valuemin={0}
      aria-valuemax={upload.total}
      aria-valuenow={done}
      className={cn(
        'pointer-events-none absolute bottom-0 left-0 h-1 bg-upload transition-[width,opacity] duration-500',
        !isRunning(upload) && 'opacity-0',
      )}
      style={{ width: `${(done / upload.total) * 100}%` }}
    />
  )
}
