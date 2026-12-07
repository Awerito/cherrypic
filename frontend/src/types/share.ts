/** A link that gives access to one folder. */
export interface Share {
  id: string
  /** secret part of the link: /s/<token> */
  token: string
  /** ISO 8601 timestamp, or null when the link never expires */
  expires_at: string | null
  created_at: string
}
