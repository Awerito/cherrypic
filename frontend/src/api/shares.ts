import type { Share } from '@/types/share'
import { del, get, post, put } from './client'

/** Everything the admin sets on a link, as the API takes it. */
export interface ShareBody {
  /** ISO 8601 timestamp, or null for a link that never expires */
  expires_at: string | null
  photo_ids: string[]
  cover_ids: string[]
  monetized: boolean
  title: string
  /** YYYY-MM-DD, or null */
  event_date: string | null
  place: string
  on_home: boolean
  on_top: boolean
  /** true takes the announced event down: the link shows its photos */
  ends_announcement: boolean
}

/** Address a visitor opens to see what the share shows. */
export const shareUrl = (share: Share) => `${location.origin}/s/${share.token}`

export const listShares = (folderId: string) =>
  get<Share[]>(`/folders/${folderId}/shares`)

export const createShare = (folderId: string, body: ShareBody) =>
  post<Share>(`/folders/${folderId}/shares`, body)

/** Sets everything the admin sets on a link, as the body has it. */
export const updateShare = (shareId: string, body: ShareBody) =>
  put<Share>(`/shares/${shareId}`, body)

export const revokeShare = (shareId: string) => del(`/shares/${shareId}`)
