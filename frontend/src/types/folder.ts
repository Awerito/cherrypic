import type { Photo } from './photo'

export interface Folder {
  id: string
  name: string
  /** whether this is the folder shown on the public home page */
  on_home: boolean
  /** ISO 8601 timestamp */
  created_at: string
}

export interface FolderDetail extends Folder {
  photos: Photo[]
}
