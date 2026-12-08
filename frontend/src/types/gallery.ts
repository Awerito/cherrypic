import type { Prices } from './order'
import type { GalleryPhoto } from './photo'

/** What a visitor holding a share link gets to see. */
export interface Gallery {
  /** name of the shared folder */
  name: string
  /** ISO 8601 timestamp, or null when the link never expires */
  expires_at: string | null
  /** day of the event, YYYY-MM-DD, or null */
  event_date: string | null
  /** where the event took place, possibly empty */
  place: string
  /** true when the photos are watermarked and cannot be downloaded */
  monetized: boolean
  photos: GalleryPhoto[]
  /** the photos that stand for the link: its cover, or its first photos without one */
  cover_ids: string[]
  /**
   * On a monetized link with samples, the watermarked thumbnail of its first
   * sample: what a preview looks like, beside the sample itself. Null otherwise
   */
  marked_sample_url: string | null
  /** on a monetized link, what its photos cost; null on a free one */
  prices: Prices | null
}
