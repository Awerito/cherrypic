import { useEffect, useState, type ReactNode } from 'react'
import type { Share } from '@/types/share'

/** how long a button says it copied, in milliseconds */
const COPIED_FOR = 1500

/**
 * Copies a full address, and tells for a moment that it was copied: only
 * the last copy shows as copied.
 */
export function useCopyLink(url: string) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), COPIED_FOR)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    await navigator.clipboard.writeText(url)
    setCopied(true)
  }
  return { copied, copy }
}

/**
 * The path of a link, /s/<token>, that copies its full address when
 * clicked: the full address would not fit where it is shown.
 */
export function LinkPath({
  link,
  onCopy,
  children,
}: {
  link: Share
  onCopy: () => void
  /** shown before the path */
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      title="Copy the full link"
      onClick={onCopy}
      className="cursor-copy truncate text-left text-xs font-heading underline"
    >
      {children}/s/{link.token}
    </button>
  )
}
