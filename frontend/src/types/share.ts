/** A link that gives access to some photos of one folder. */
export interface Share {
  id: string
  /** secret part of the link: /s/<token> */
  token: string
  /** ISO 8601 timestamp, or null when the link never expires */
  expires_at: string | null
  /** the photos the link shows, ordered by filename */
  photo_ids: string[]
  /** how many those are */
  photo_count: number
  /** the photos that stand for the link, among the ones it shows */
  cover_ids: string[]
  /** true when it shows watermarked photos and lets nothing be downloaded */
  monetized: boolean
  /** empty when the link goes by the name of its folder */
  title: string
  /** day of the event the photos are from, YYYY-MM-DD, or null */
  event_date: string | null
  /** where that event took place, possibly empty */
  place: string
  /** true when anyone finds the link on the home page */
  on_home: boolean
  /** true when it is the link on top of the home page */
  on_top: boolean
  created_at: string
}
