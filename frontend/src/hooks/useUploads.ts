import { createContext, useContext } from 'react'
import type { Photo } from '@/types/photo'

/** Progress of the photos being uploaded into one folder. */
export interface Upload {
  total: number
  uploaded: number
  failed: number
  /** the photos stored so far, in the order they finished */
  photos: Photo[]
}

export const isRunning = (upload: Upload) =>
  upload.uploaded + upload.failed < upload.total

export interface Uploads {
  /** progress per folder id, for every folder uploaded to since the page loaded */
  uploads: Record<string, Upload>
  /**
   * Uploads the files into the folder, joining its running upload if any.
   * Resolves, once that upload is done, with how many photos it stored.
   */
  start: (folderId: string, files: File[]) => Promise<number>
}

/** Filled in by UploadsProvider. */
export const UploadsContext = createContext<Uploads | null>(null)

export function useUploads(): Uploads {
  const uploads = useContext(UploadsContext)
  if (!uploads) throw new Error('useUploads needs an UploadsProvider above it')
  return uploads
}
