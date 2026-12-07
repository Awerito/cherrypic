import { useState } from 'react'
import { shareUrl } from '@/api/shares'
import { CopyLinkButton } from '@/components/CopyLinkButton'
import { LifetimeSelect } from '@/components/LifetimeSelect'
import { Button } from '@/components/ui/button'
import type { Share } from '@/types/share'

interface SharePanelProps {
  shares: Share[]
  /** creates a link to the whole folder lasting lifetime ms, forever when null */
  onCreate: (lifetime: number | null) => void
  onRevoke: (share: Share) => void
}

/** Lists the share links of a folder and creates links to the whole folder. */
export function SharePanel({ shares, onCreate, onRevoke }: SharePanelProps) {
  const [lifetime, setLifetime] = useState<number | null>(null)

  return (
    <section className="flex flex-col gap-4 rounded-base border-2 border-border bg-secondary-background p-4 shadow-shadow">
      <h2 className="text-xl">Share links</h2>

      <div className="flex flex-wrap gap-3">
        <LifetimeSelect value={lifetime} onChange={setLifetime} />
        <Button onClick={() => onCreate(lifetime)}>
          Create link to the whole folder
        </Button>
      </div>

      {shares.length === 0 ? (
        <p>Nobody else can see this folder yet</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {shares.map((share) => (
            <li
              key={share.id}
              className="flex flex-wrap items-center gap-3 border-t-2 border-border pt-3"
            >
              <div className="min-w-0 flex-1">
                <a
                  href={shareUrl(share)}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate font-heading underline"
                >
                  {shareUrl(share)}
                </a>
                <span className="text-sm">
                  {share.photo_count === null
                    ? 'Whole folder'
                    : `${share.photo_count} selected photos`}
                  {' · '}
                  {share.expires_at
                    ? `expires ${new Date(share.expires_at).toLocaleString()}`
                    : 'never expires'}
                </span>
              </div>
              <CopyLinkButton url={shareUrl(share)} />
              <Button variant="neutral" onClick={() => onRevoke(share)}>
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
