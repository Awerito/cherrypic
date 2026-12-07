import { isRunning, type Upload } from '@/hooks/useUploads'

/** Progress bar of the photos being uploaded into a folder. */
export function UploadBar({ upload }: { upload: Upload }) {
  const { total, uploaded, failed } = upload
  const done = uploaded + failed
  return (
    <div role="status" className="flex flex-col gap-1">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-4 overflow-hidden rounded-base border-2 border-border bg-secondary-background"
      >
        <div
          className="h-full bg-main transition-[width]"
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
      <span className="text-sm font-heading">
        {isRunning(upload) ? 'Uploading' : 'Uploaded'} {uploaded} of {total}
        {failed > 0 && <span className="text-red-600"> · {failed} failed</span>}
      </span>
    </div>
  )
}
