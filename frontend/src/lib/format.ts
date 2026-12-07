/** Formats an ISO 8601 timestamp as a short date such as "6 Dec 2026". */
export const formatDate = (timestamp: string) =>
  new Date(timestamp).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

/** Counts things in English: plural(1, 'photo') is "1 photo", plural(3, 'photo') "3 photos". */
export const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? '' : 's'}`
