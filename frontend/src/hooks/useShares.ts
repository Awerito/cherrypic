import { useCallback, useEffect, useState } from 'react'
import { listShares } from '@/api/shares'
import type { Share } from '@/types/share'

/** The share links of one folder, and a way to read them again. */
export function useShares(folderId: string) {
  const [shares, setShares] = useState<Share[]>([])

  const reload = useCallback(
    () => listShares(folderId).then(setShares),
    [folderId],
  )

  useEffect(() => {
    reload()
  }, [reload])

  return { shares, reload }
}
