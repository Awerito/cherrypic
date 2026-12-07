import type { Share } from '@/types/share'
import { del, get, post } from './client'

/** Address a visitor opens to see what the share shows. */
export const shareUrl = (share: Share) => `${location.origin}/s/${share.token}`

export const listShares = (folderId: string) =>
  get<Share[]>(`/folders/${folderId}/shares`)

/**
 * Creates a link to the folder.
 *
 * expiresAt null makes a link that never expires. photoIds null makes a
 * link to the whole folder, a list limits the link to those photos.
 */
export const createShare = (
  folderId: string,
  expiresAt: Date | null,
  photoIds: string[] | null,
) =>
  post<Share>(`/folders/${folderId}/shares`, {
    expires_at: expiresAt?.toISOString() ?? null,
    photo_ids: photoIds,
  })

export const revokeShare = (shareId: string) => del(`/shares/${shareId}`)
