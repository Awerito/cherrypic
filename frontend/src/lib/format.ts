import i18n from '@/i18n'

/**
 * Formats an ISO 8601 timestamp as a short date such as "6 Dec 2026", in the
 * language of the site.
 */
export const formatDate = (timestamp: string) =>
  new Date(timestamp).toLocaleDateString(i18n.resolvedLanguage, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

/** Formats a day written YYYY-MM-DD as a short date such as "12 Dec 2026". */
export const formatDay = (day: string) =>
  // with a time and no zone it is read as local time: a bare day would be
  // read as UTC, and shown as the day before west of Greenwich
  formatDate(`${day}T00:00`)

/** Counts things in English: plural(1, 'photo') is "1 photo", plural(3, 'photo') "3 photos". */
export const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? '' : 's'}`
