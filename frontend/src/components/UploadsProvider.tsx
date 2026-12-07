import { useEffect, useRef, useState, type ReactNode } from 'react'
import { uploadPhoto } from '@/api/photos'
import { isRunning, UploadsContext, type Upload } from '@/hooks/useUploads'

/** uploads running at the same time, per folder */
const PARALLEL = 4

/** A batch being uploaded into one folder. */
interface Run {
  /** files still waiting: workers take from here */
  queue: File[]
  /** resolves with how many photos the batch stored, once it is done */
  finished: Promise<number>
}

/**
 * Keeps uploads alive while the admin moves between pages, and lets several
 * folders upload at once.
 */
export function UploadsProvider({ children }: { children: ReactNode }) {
  const [uploads, setUploads] = useState<Record<string, Upload>>({})
  // the batch running for each folder, absent once it has finished
  const runs = useRef<Record<string, Run>>({})

  // closing or reloading the tab mid-upload loses the files not sent yet:
  // the browser asks for confirmation while any upload is running
  const anyRunning = Object.values(uploads).some(isRunning)
  useEffect(() => {
    if (!anyRunning) return
    const confirmLeaving = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', confirmLeaving)
    return () => window.removeEventListener('beforeunload', confirmLeaving)
  }, [anyRunning])

  function change(folderId: string, update: (upload: Upload) => Upload) {
    setUploads((current) => ({
      ...current,
      [folderId]: update(current[folderId]),
    }))
  }

  // keeps taking the next file of the folder until none is left, and
  // returns how many it stored
  async function work(folderId: string, queue: File[]): Promise<number> {
    let stored = 0
    for (let file = queue.shift(); file; file = queue.shift()) {
      try {
        const photo = await uploadPhoto(folderId, file)
        stored++
        change(folderId, (upload) => ({
          ...upload,
          uploaded: upload.uploaded + 1,
          photos: [...upload.photos, photo],
        }))
      } catch {
        change(folderId, (upload) => ({ ...upload, failed: upload.failed + 1 }))
      }
    }
    return stored
  }

  function start(folderId: string, files: File[]): Promise<number> {
    const running = runs.current[folderId]
    if (running) {
      // its workers are still busy: they take the new files too
      running.queue.push(...files)
      change(folderId, (upload) => ({
        ...upload,
        total: upload.total + files.length,
      }))
      return running.finished
    }

    const queue = [...files]
    change(folderId, () => ({
      total: files.length,
      uploaded: 0,
      failed: 0,
      photos: [],
    }))
    const workers = Array.from({ length: PARALLEL }, () =>
      work(folderId, queue),
    )
    const finished = Promise.all(workers).then((counts) => {
      delete runs.current[folderId]
      return counts.reduce((sum, count) => sum + count, 0)
    })
    runs.current[folderId] = { queue, finished }
    return finished
  }

  return <UploadsContext value={{ uploads, start }}>{children}</UploadsContext>
}
