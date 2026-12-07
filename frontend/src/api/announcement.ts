import type { Announcement } from '@/types/announcement'
import { del, get, put } from './client'

/** The event announced on the home page, null when there is none. */
export const getAnnouncement = () => get<Announcement | null>('/announcement')

/** Announces an event, in place of the one announced before, if any. */
export const announce = (announcement: Announcement) =>
  put<Announcement>('/announcement', announcement)

/** Takes the announcement down. */
export const removeAnnouncement = () => del('/announcement')
