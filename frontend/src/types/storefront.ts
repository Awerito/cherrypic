import type { Announcement } from './announcement'
import type { GalleryPhoto } from './photo'

/** A link on the home page, as anyone sees it there. */
export interface Album {
  /** opens the album: /s/<token> */
  token: string
  /** the title of the link, or the name of its folder when it has none */
  title: string
  /** day of the event, YYYY-MM-DD, or null */
  event_date: string | null
  /** where the event took place, possibly empty */
  place: string
  /** true when its photos are watermarked and cannot be downloaded, cover aside */
  monetized: boolean
  /** true when it is the album on top of the home page */
  on_top: boolean
  photo_count: number
  /** how many of its photos are free: all of them unless it is monetized */
  free_count: number
  /** the photos that stand for it: its cover, or its first photos without one */
  cover: GalleryPhoto[]
}

/** The public home page: what is coming, and the albums on show. */
export interface Storefront {
  announcement: Announcement | null
  /** the album on top first, then newest first */
  albums: Album[]
}
