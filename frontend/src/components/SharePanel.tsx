import { useEffect, useState } from 'react'
import { createShare, listShares, revokeShare } from '@/api/shares'
import { Button } from '@/components/ui/button'
import type { Share } from '@/types/share'

const HOUR = 60 * 60 * 1000

/** lifetimes offered for a new link, in milliseconds */
const LIFETIMES = [
  { label: 'Never expires', duration: null },
  { label: 'Expires in 1 hour', duration: HOUR },
  { label: 'Expires in 1 day', duration: 24 * HOUR },
  { label: 'Expires in 7 days', duration: 7 * 24 * HOUR },
  { label: 'Expires in 30 days', duration: 30 * 24 * HOUR },
]

const shareUrl = (share: Share) => `${location.origin}/s/${share.token}`

/** Creates, lists and revokes the share links of one folder. */
export function SharePanel({ folderId }: { folderId: string }) {
  const [shares, setShares] = useState<Share[]>([])
  // position in LIFETIMES chosen for the next link
  const [lifetime, setLifetime] = useState(0)
  // id of the link whose URL was just copied, to confirm it on its button
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    listShares(folderId).then(setShares)
  }, [folderId])

  async function handleCreate() {
    const { duration } = LIFETIMES[lifetime]
    const expiresAt = duration === null ? null : new Date(Date.now() + duration)
    const share = await createShare(folderId, expiresAt)
    setShares((current) => [share, ...current])
  }

  async function handleCopy(share: Share) {
    await navigator.clipboard.writeText(shareUrl(share))
    setCopiedId(share.id)
  }

  async function handleRevoke(share: Share) {
    await revokeShare(share.id)
    setShares((current) => current.filter((other) => other.id !== share.id))
  }

  return (
    <section className="flex flex-col gap-4 rounded-base border-2 border-border bg-secondary-background p-4 shadow-shadow">
      <h2 className="text-xl">Share links</h2>

      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Link lifetime"
          value={lifetime}
          onChange={(event) => setLifetime(Number(event.target.value))}
          className="rounded-base border-2 border-border bg-secondary-background px-3 py-2 font-base"
        >
          {LIFETIMES.map(({ label }, index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
        </select>
        <Button onClick={handleCreate}>Create link</Button>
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
                  {share.expires_at
                    ? `Expires ${new Date(share.expires_at).toLocaleString()}`
                    : 'Never expires'}
                </span>
              </div>
              <Button variant="neutral" onClick={() => handleCopy(share)}>
                {copiedId === share.id ? 'Copied' : 'Copy link'}
              </Button>
              <Button variant="neutral" onClick={() => handleRevoke(share)}>
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
