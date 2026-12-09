import { useState, type ReactNode } from 'react'
import { shareUrl } from '@/api/shares'
import type { Share } from '@/types/share'

/** Copies the full address of a link, and tells whether it was copied. */
export function useCopyLink(link: Share) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    await navigator.clipboard.writeText(shareUrl(link))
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
