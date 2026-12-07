import { useState } from 'react'
import { shareUrl } from '@/api/shares'
import { CopyLinkButton } from '@/components/CopyLinkButton'
import { LifetimeSelect } from '@/components/LifetimeSelect'
import { Button } from '@/components/ui/button'
import type { Share } from '@/types/share'

interface SelectionBarProps {
  /** how many photos are selected, out of total */
  count: number
  total: number
  onSelectAll: () => void
  onClear: () => void
  /** creates a link to the selected photos lasting lifetime ms, forever when null */
  onShare: (lifetime: number | null) => Promise<Share>
  onDelete: () => void
}

/**
 * Bar above the photo grid that acts on the selected photos: share them
 * through their own link, or delete them.
 */
export function SelectionBar({
  count,
  total,
  onSelectAll,
  onClear,
  onShare,
  onDelete,
}: SelectionBarProps) {
  const [lifetime, setLifetime] = useState<number | null>(null)
  // the link made last from this bar, shown so it can be copied right away
  const [created, setCreated] = useState<Share | null>(null)

  return (
    <div className="sticky top-0 z-10 flex flex-col gap-3 rounded-base border-2 border-border bg-secondary-background p-3 shadow-shadow">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="neutral"
          onClick={count === total ? onClear : onSelectAll}
        >
          {count === total ? 'Clear selection' : 'Select all'}
        </Button>

        {count === 0 ? (
          <span className="text-sm">
            Tick photos to share just those, or to delete them
          </span>
        ) : (
          <>
            <span className="font-heading">{count} selected</span>
            <LifetimeSelect value={lifetime} onChange={setLifetime} />
            <Button onClick={async () => setCreated(await onShare(lifetime))}>
              Create link to these {count}
            </Button>
            <Button variant="neutral" onClick={onDelete}>
              Delete these {count}
            </Button>
          </>
        )}
      </div>

      {created && (
        <div className="flex flex-wrap items-center gap-3 border-t-2 border-border pt-3">
          <span className="min-w-0 flex-1 truncate">
            Link to {created.photo_count} photos:{' '}
            <a
              href={shareUrl(created)}
              target="_blank"
              rel="noreferrer"
              className="font-heading underline"
            >
              {shareUrl(created)}
            </a>
          </span>
          <CopyLinkButton url={shareUrl(created)} />
        </div>
      )}
    </div>
  )
}
