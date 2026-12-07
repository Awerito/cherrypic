import { useState } from 'react'
import { Link } from 'react-router'
import { shareUrl } from '@/api/shares'
import { Button, buttonVariants } from '@/components/ui/button'
import { formatDate, plural } from '@/lib/format'
import type { Share } from '@/types/share'

interface ShareRowProps {
  share: Share
  /** tags the link as the one made last */
  isNew: boolean
  /** fires when the mouse enters the row */
  onHover: () => void
}

/**
 * One share link in the folder panel: its short path, what it shares, until
 * when and where it stands. Clicking the path or "Copy link" copies the full
 * URL, and "Open" leads to the page that changes the link.
 */
export function ShareRow({ share, isNew, onHover }: ShareRowProps) {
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
        {share.title && (
          <>
            <b>{share.title}</b>
            {' · '}
          </>
        )}
        {plural(share.photo_count, 'photo')}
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
        {share.on_home && (
          <>
            {' · '}
            <b>
              {share.on_top ? 'on top of the home page' : 'on the home page'}
            </b>
          </>
        )}
      </span>
      <span className="flex gap-2">
        <Button variant="neutral" size="xs" onClick={handleCopy}>
          {copied ? 'Copied' : 'Copy link'}
        </Button>
        <Link
          to={`links/${share.id}`}
          className={buttonVariants({ variant: 'neutral', size: 'xs' })}
        >
          Open
        </Link>
      </span>
    </li>
  )
}
