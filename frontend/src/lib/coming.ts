const DAY = 24 * 60 * 60 * 1000

/** What the announcement of an event says at one moment around its day. */
export interface Coming {
  /** the label of the announcement */
  label: string
  /** how far the event is, empty when its day is not known */
  when: string
}

/**
 * Tells what to say about an announced event on a given day. eventDate is
 * the day of the event, YYYY-MM-DD, or null when it has none.
 */
export function coming(eventDate: string | null, today: Date): Coming {
  if (!eventDate) return { label: 'Coming soon', when: '' }
  // both as the midnight that starts the day, in local time: with a time and
  // no zone the day of the event is read as local too
  const event = new Date(`${eventDate}T00:00`)
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  // rounded: a day is an hour longer or shorter where clocks change
  const days = Math.round((event.getTime() - start.getTime()) / DAY)
  if (days > 1) return { label: 'Coming soon', when: `in ${days} days` }
  if (days === 1) return { label: 'Coming soon', when: 'tomorrow' }
  if (days === 0) return { label: 'Today', when: 'shooting now' }
  return { label: 'Photos soon', when: 'on the way' }
}
