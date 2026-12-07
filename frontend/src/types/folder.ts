import type { Photo } from './photo'

export interface Folder {
  id: string
  name: string
  /** ISO 8601 timestamp */
  created_at: string
}

export interface FolderDetail extends Folder {
  photos: Photo[]
}
