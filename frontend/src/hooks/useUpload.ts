import { useState } from 'react'
import { uploadPhoto } from '@/api/photos'
import type { Photo } from '@/types/photo'

/** uploads running at the same time */
const PARALLEL = 4

export interface UploadProgress {
  total: number
  uploaded: number
  failed: number
}

/** Uploads batches of images into a folder, a few at a time. */
export function useUpload() {
  // null while no batch has been started
  const [progress, setProgress] = useState<UploadProgress | null>(null)

  /**
   * Uploads the files and resolves when every one has either been stored
   * or failed. onPhoto fires for each photo as soon as it is processed.
   */
  async function upload(
    folderId: string,
    files: File[],
    onPhoto?: (photo: Photo) => void,
  ) {
    const pending = [...files]
    const current: UploadProgress = {
      total: files.length,
      uploaded: 0,
      failed: 0,
    }
    setProgress({ ...current })

    // each worker keeps taking the next file until none is left
    async function worker() {
      for (let file = pending.shift(); file; file = pending.shift()) {
        try {
          const photo = await uploadPhoto(folderId, file)
          current.uploaded++
          onPhoto?.(photo)
        } catch {
          current.failed++
        }
        setProgress({ ...current })
      }
    }
    await Promise.all(Array.from({ length: PARALLEL }, worker))
  }

  const uploading =
    progress !== null && progress.uploaded + progress.failed < progress.total

  return { upload, progress, uploading }
}
