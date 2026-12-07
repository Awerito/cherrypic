import type { Share } from '@/types/share'
import { del, get, post } from './client'

export const listShares = (folderId: string) =>
  get<Share[]>(`/folders/${folderId}/shares`)

/** Creates a link to the folder. Pass null for one that never expires. */
export const createShare = (folderId: string, expiresAt: Date | null) =>
  post<Share>(`/folders/${folderId}/shares`, {
    expires_at: expiresAt?.toISOString() ?? null,
  })

export const revokeShare = (shareId: string) => del(`/shares/${shareId}`)
