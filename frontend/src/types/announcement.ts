/** An event whose photos are still to come, told on the home page. */
export interface Announcement {
  name: string
  /** day of the event, YYYY-MM-DD, or null */
  event_date: string | null
  /** where it takes place, possibly empty */
  place: string
}
