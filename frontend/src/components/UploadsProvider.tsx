import { useRef, useState, type ReactNode } from 'react'
import { uploadPhoto } from '@/api/photos'
import { isRunning, UploadsContext, type Upload } from '@/hooks/useUploads'

/** uploads running at the same time, per folder */
const PARALLEL = 4

/**
 * Keeps uploads alive while the admin moves between pages, and lets several
 * folders upload at once.
 */
export function UploadsProvider({ children }: { children: ReactNode }) {
  const [uploads, setUploads] = useState<Record<string, Upload>>({})
  // files still waiting, per folder: workers take from here
  const queues = useRef<Record<string, File[]>>({})

  function change(folderId: string, update: (upload: Upload) => Upload) {
    setUploads((current) => ({
      ...current,
      [folderId]: update(current[folderId]),
    }))
  }

  // each worker keeps taking the next file of the folder until none is left
  async function work(folderId: string) {
    const queue = queues.current[folderId]
    for (let file = queue.shift(); file; file = queue.shift()) {
      try {
        const photo = await uploadPhoto(folderId, file)
        change(folderId, (upload) => ({
          ...upload,
          uploaded: upload.uploaded + 1,
          photos: [...upload.photos, photo],
        }))
      } catch {
        change(folderId, (upload) => ({ ...upload, failed: upload.failed + 1 }))
      }
    }
  }

  function start(folderId: string, files: File[]) {
    const running = uploads[folderId]
    if (running && isRunning(running)) {
      // a worker is still busy with this folder: it takes the new files too
      queues.current[folderId].push(...files)
      change(folderId, (upload) => ({
        ...upload,
        total: upload.total + files.length,
      }))
      return
    }
    queues.current[folderId] = [...files]
    change(folderId, () => ({
      total: files.length,
      uploaded: 0,
      failed: 0,
      photos: [],
    }))
    for (let worker = 0; worker < PARALLEL; worker++) work(folderId)
  }

  return <UploadsContext value={{ uploads, start }}>{children}</UploadsContext>
}
