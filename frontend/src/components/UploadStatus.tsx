import type { UploadProgress } from '@/hooks/useUpload'

/** One-line report of a running or finished upload batch. */
export function UploadStatus({ progress }: { progress: UploadProgress }) {
  const { total, uploaded, failed } = progress
  const finished = uploaded + failed === total
  return (
    <p role="status" className="font-heading">
      {finished ? 'Uploaded' : 'Uploading'} {uploaded} of {total} photos
      {failed > 0 && <span className="text-red-600"> · {failed} failed</span>}
    </p>
  )
}
