import { useCallback, useEffect, useState } from 'react'
import {
  createShare,
  listShares,
  revokeShare,
  setShareMonetized,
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
   * photoIds are the photos it shows, null for every photo the folder holds
   * right now.
   */
  async function create(
    lifetime: number | null,
    photoIds: string[] | null,
    isMonetized: boolean,
  ) {
    const expiresAt = lifetime === null ? null : new Date(Date.now() + lifetime)
    const share = await createShare(folderId, expiresAt, photoIds, isMonetized)
    setShares((current) => [share, ...current])
    return share
  }

  /** Monetizes a link, or stops monetizing it. */
  async function monetize(share: Share, isMonetized: boolean) {
    const updated = await setShareMonetized(share.id, isMonetized)
    setShares((current) =>
      current.map((other) => (other.id === updated.id ? updated : other)),
    )
  }

  async function revoke(share: Share) {
    await revokeShare(share.id)
    setShares((current) => current.filter((other) => other.id !== share.id))
  }

  return { shares, create, monetize, revoke, reload }
}
