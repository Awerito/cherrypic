const DAY = 24 * 60 * 60 * 1000

/**
 * What the announcement of an event says at one moment around its day, as
 * the names of its texts in the dictionary, under `coming`.
 */
export interface Coming {
  /** the label of the announcement */
  label: 'soon' | 'today' | 'photos_soon'
  /** how far the event is, null when its day is not known */
  when: 'in_days' | 'tomorrow' | 'now' | 'on_the_way' | null
  /** the days left to the event, for `in_days` */
  days: number
}

/**
 * Tells what to say about an announced event on a given day. eventDate is
 * the day of the event, YYYY-MM-DD, or null when it has none.
 */
export function coming(eventDate: string | null, today: Date): Coming {
  if (!eventDate) return { label: 'soon', when: null, days: 0 }
  // both as the midnight that starts the day, in local time: with a time and
  // no zone the day of the event is read as local too
  const event = new Date(`${eventDate}T00:00`)
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  // rounded: a day is an hour longer or shorter where clocks change
  const days = Math.round((event.getTime() - start.getTime()) / DAY)
  if (days > 1) return { label: 'soon', when: 'in_days', days }
  if (days === 1) return { label: 'soon', when: 'tomorrow', days }
  if (days === 0) return { label: 'today', when: 'now', days }
  return { label: 'photos_soon', when: 'on_the_way', days }
}
