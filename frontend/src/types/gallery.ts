import type { GalleryPhoto } from './photo'

/** What a visitor holding a share link gets to see. */
export interface Gallery {
  /** name of the shared folder */
  name: string
  /** ISO 8601 timestamp, or null when the link never expires */
  expires_at: string | null
  /** true when the photos are watermarked and cannot be downloaded */
  monetized: boolean
  photos: GalleryPhoto[]
}
