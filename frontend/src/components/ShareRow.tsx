import { useState } from 'react'
import { shareUrl } from '@/api/shares'
import { Button } from '@/components/ui/button'
import { formatDate, plural } from '@/lib/format'
import type { Share } from '@/types/share'

interface ShareRowProps {
  share: Share
  /** tags the link as the one made last */
  isNew: boolean
  /** asks to monetize the link, or to stop monetizing it */
  onMonetize: (isMonetized: boolean) => void
  onRevoke: () => void
  /** fires when the mouse enters the row */
  onHover: () => void
}

/**
 * One share link in the folder panel: its short path, what it shares, until
 * when and whether it is monetized. Clicking the path or "Copy link" copies
 * the full URL.
 */
export function ShareRow({
  share,
  isNew,
  onMonetize,
  onRevoke,
  onHover,
}: ShareRowProps) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(shareUrl(share))
    setCopied(true)
  }

  return (
    <li
      className="flex flex-col gap-1 rounded-base px-1.5 py-1.5 hover:bg-background"
      onMouseEnter={onHover}
    >
      <button
        type="button"
        title="Copy the full link"
        onClick={handleCopy}
        className="cursor-copy truncate text-left text-xs font-heading underline"
      >
        {isNew && (
          <span className="mr-1.5 inline-block rounded-base border-2 border-border bg-main px-1 no-underline">
            new
          </span>
        )}
        {/* the path alone: the full URL would not fit the panel */}
        /s/{share.token}
      </button>
      <span className="text-xs">
        {share.photo_count === null
          ? 'Whole folder'
          : `${plural(share.photo_count, 'photo')} selected`}
        {' · '}
        {share.expires_at
          ? `expires ${formatDate(share.expires_at)}`
          : 'never expires'}
        {share.monetized && (
          <>
            {' · '}
            <b>monetized</b>
          </>
        )}
      </span>
      <span className="flex gap-2">
        <Button variant="neutral" size="xs" onClick={handleCopy}>
          {copied ? 'Copied' : 'Copy link'}
        </Button>
        <Button
          variant="neutral"
          size="xs"
          onClick={() => onMonetize(!share.monetized)}
        >
          {share.monetized ? 'Make free' : 'Monetize'}
        </Button>
        <Button variant="neutral" size="xs" onClick={onRevoke}>
          Revoke
        </Button>
      </span>
    </li>
  )
}
