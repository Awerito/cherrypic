import type { Share } from '@/types/share'
import { del, get, post, put } from './client'

/** Address a visitor opens to see what the share shows. */
export const shareUrl = (share: Share) => `${location.origin}/s/${share.token}`

export const listShares = (folderId: string) =>
  get<Share[]>(`/folders/${folderId}/shares`)

/**
 * Creates a link to the folder.
 *
 * expiresAt null makes a link that never expires. photoIds are the photos
 * the link shows, null for every photo the folder holds right now. A
 * monetized link shows watermarked photos and lets nothing be downloaded.
 */
export const createShare = (
  folderId: string,
  expiresAt: Date | null,
  photoIds: string[] | null,
  isMonetized: boolean,
) =>
  post<Share>(`/folders/${folderId}/shares`, {
    expires_at: expiresAt?.toISOString() ?? null,
    photo_ids: photoIds,
    monetized: isMonetized,
  })

/** Monetizes a link, or stops monetizing it. */
export const setShareMonetized = (shareId: string, isMonetized: boolean) =>
  put<Share>(`/shares/${shareId}/monetized`, { monetized: isMonetized })

export const revokeShare = (shareId: string) => del(`/shares/${shareId}`)
