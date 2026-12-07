/** A link that gives access to one folder, or to some of its photos. */
export interface Share {
  id: string
  /** secret part of the link: /s/<token> */
  token: string
  /** ISO 8601 timestamp, or null when the link never expires */
  expires_at: string | null
  /** the photos the link is limited to, null when it shows the whole folder */
  photo_ids: string[] | null
  /** how many those are */
  photo_count: number | null
  /** true when it shows watermarked photos and lets nothing be downloaded */
  protected: boolean
  created_at: string
}
