import type { Photo } from './photo'
import type { Share } from './share'

/** One of the few photos that represent a folder in the folder list. */
export interface CoverPhoto {
  id: string
  width: number
  height: number
  /** short-lived URL served by the storage server */
  thumb_url: string
}

export interface Folder {
  id: string
  name: string
  /** whether this is the folder shown on the public home page */
  on_home: boolean
  /** ISO 8601 timestamp */
  created_at: string
  /** how many processed photos the folder holds */
  photo_count: number
  /** its first photos by filename */
  cover: CoverPhoto[]
  /** its share links that are still valid, newest first */
  shares: Share[]
}

export interface FolderDetail extends Folder {
  photos: Photo[]
}
