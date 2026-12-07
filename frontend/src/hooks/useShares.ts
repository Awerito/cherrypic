import { useCallback, useEffect, useState } from 'react'
import {
  createShare,
  listShares,
  revokeShare,
  setShareProtected,
} from '@/api/shares'
import type { Share } from '@/types/share'

/** The share links of one folder, with the actions that change them. */
export function useShares(folderId: string) {
  const [shares, setShares] = useState<Share[]>([])

  const reload = useCallback(
    () => listShares(folderId).then(setShares),
    [folderId],
  )

  useEffect(() => {
    reload()
  }, [reload])

  /**
   * Creates a link that lasts lifetime milliseconds, or forever when null.
   * photoIds null shares the whole folder, a list shares only those photos.
   */
  async function create(
    lifetime: number | null,
    photoIds: string[] | null,
    isProtected: boolean,
  ) {
    const expiresAt = lifetime === null ? null : new Date(Date.now() + lifetime)
    const share = await createShare(folderId, expiresAt, photoIds, isProtected)
    setShares((current) => [share, ...current])
    return share
  }

  /** Protects a link, or stops protecting it. */
  async function protect(share: Share, isProtected: boolean) {
    const updated = await setShareProtected(share.id, isProtected)
    setShares((current) =>
      current.map((other) => (other.id === updated.id ? updated : other)),
    )
  }

  async function revoke(share: Share) {
    await revokeShare(share.id)
    setShares((current) => current.filter((other) => other.id !== share.id))
  }

  return { shares, create, protect, revoke, reload }
}
