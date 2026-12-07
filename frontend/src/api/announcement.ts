import type { Announcement } from '@/types/announcement'
import { get } from './client'

/** The event announced on the home page, null when there is none. */
export const getAnnouncement = () => get<Announcement | null>('/announcement')
