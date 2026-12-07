import { House } from 'lucide-react'
import { useRef, useState, type ChangeEvent } from 'react'
import { shareUrl } from '@/api/shares'
import { CopyLinkButton } from '@/components/CopyLinkButton'
import { LifetimeSelect } from '@/components/LifetimeSelect'
import { UploadLine } from '@/components/UploadLine'
import { Button } from '@/components/ui/button'
import { isRunning, type Upload } from '@/hooks/useUploads'
import { formatDate, plural } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { FolderDetail } from '@/types/folder'
import type { Share } from '@/types/share'

interface FolderPanelProps {
  folder: FolderDetail
  /** the upload into this folder since the page loaded, if there was one */
  upload?: Upload
  shares: Share[]
  /** how many photos are ticked in the grid */
  selectedCount: number
  onHome: (onHome: boolean) => void
  onAddPhotos: (files: File[]) => void
  /**
   * Creates a link lasting lifetime ms, forever when null. It shares the
   * ticked photos, or the whole folder when none is ticked.
   */
  onCreateLink: (lifetime: number | null) => Promise<Share>
  onRevoke: (share: Share) => void
  /** tells which link the mouse is over, null when it leaves the list */
  onHoverShare: (share: Share | null) => void
  onSelectAll: () => void
  onClearSelection: () => void
  onDeleteSelected: () => void
  onDeleteFolder: () => void
}

const heading = 'text-xs font-heading tracking-wider uppercase'
const section = 'relative flex flex-col gap-2.5 p-3.5'

/**
 * Everything that can be done to a folder, in one column that stays in view
 * beside the photos.
 */
export function FolderPanel({
  folder,
  upload,
  shares,
  selectedCount,
  onHome,
  onAddPhotos,
  onCreateLink,
  onRevoke,
  onHoverShare,
  onSelectAll,
  onClearSelection,
  onDeleteSelected,
  onDeleteFolder,
}: FolderPanelProps) {
  const [lifetime, setLifetime] = useState<number | null>(null)
  // the link made last, tagged "new" in the list
  const [newestId, setNewestId] = useState<string | null>(null)
  const filePicker = useRef<HTMLInputElement>(null)
  const uploading = upload !== undefined && isRunning(upload)
  const everySelected = selectedCount === folder.photos.length

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    onAddPhotos(Array.from(event.target.files ?? []))
    // lets the same files be picked again later
    event.target.value = ''
  }

  async function handleCreate() {
    const share = await onCreateLink(lifetime)
    setNewestId(share.id)
  }

  return (
    <aside className="sticky top-4 flex flex-col divide-y-2 divide-border rounded-base border-2 border-border bg-secondary-background shadow-shadow">
      <section className={section}>
        <h2 className={heading}>Folder</h2>
        <p className="text-xs">
          {plural(folder.photos.length, 'photo')} · uploaded{' '}
          {formatDate(folder.created_at)}
        </p>
        <Button
          variant={folder.on_home ? 'default' : 'neutral'}
          aria-pressed={folder.on_home}
          onClick={() => onHome(!folder.on_home)}
        >
          <House />
          {folder.on_home ? 'On home' : 'Put on home'}
        </Button>
        <Button variant="neutral" onClick={() => filePicker.current?.click()}>
          + Add photos
        </Button>
        <input
          ref={filePicker}
          type="file"
          multiple
          accept="image/*"
          hidden
          onChange={handleFiles}
        />
        <p className="text-xs">
          {uploading
            ? `Uploading ${upload.uploaded} of ${upload.total}`
            : 'or drop them anywhere on this page'}
          {upload && upload.failed > 0 && (
            <span className="font-heading text-red-600">
              {' '}
              · {upload.failed} failed
            </span>
          )}
        </p>
        {upload && <UploadLine upload={upload} />}
      </section>

      {/* sits right above Share: what is selected is what gets shared */}
      <section className={section}>
        <h2 className={heading}>Selection</h2>
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-heading">
            {selectedCount} of {folder.photos.length} selected
          </p>
          <span className="flex gap-3 text-xs">
            {!everySelected && (
              <button
                type="button"
                className="cursor-pointer underline"
                onClick={onSelectAll}
              >
                Select all
              </button>
            )}
            {selectedCount > 0 && (
              <button
                type="button"
                className="cursor-pointer underline"
                onClick={onClearSelection}
              >
                Clear
              </button>
            )}
          </span>
        </div>
        {selectedCount > 0 && (
          <Button variant="danger" onClick={onDeleteSelected}>
            Delete {plural(selectedCount, 'photo')}
          </Button>
        )}
      </section>

      <section className={section}>
        <h2 className={heading}>Share</h2>
        <LifetimeSelect value={lifetime} onChange={setLifetime} />
        <Button onClick={handleCreate}>
          {selectedCount === 0
            ? 'Create link to the whole folder'
            : `Create link to ${plural(selectedCount, 'photo')}`}
        </Button>

        {/* many links scroll here instead of making the panel grow */}
        <ul
          className="-mx-1.5 flex max-h-56 flex-col overflow-y-auto"
          onMouseLeave={() => onHoverShare(null)}
        >
          {shares.map((share) => (
            <li
              key={share.id}
              className="flex flex-col gap-1 rounded-base px-1.5 py-1.5 hover:bg-background"
              onMouseEnter={() => onHoverShare(share)}
            >
              <a
                href={shareUrl(share)}
                target="_blank"
                rel="noreferrer"
                className="truncate text-xs font-heading underline"
              >
                {share.id === newestId && (
                  <span className="mr-1.5 inline-block rounded-base border-2 border-border bg-main px-1 no-underline">
                    new
                  </span>
                )}
                {shareUrl(share)}
              </a>
              <span className="text-xs">
                {share.photo_count === null
                  ? 'Whole folder'
                  : `${plural(share.photo_count, 'photo')} selected`}
                {' · '}
                {share.expires_at
                  ? `expires ${formatDate(share.expires_at)}`
                  : 'never expires'}
              </span>
              <span className="flex gap-2">
                <CopyLinkButton url={shareUrl(share)} />
                <Button
                  variant="neutral"
                  size="xs"
                  onClick={() => onRevoke(share)}
                >
                  Revoke
                </Button>
              </span>
            </li>
          ))}
        </ul>
        {shares.length === 0 && (
          <p className="text-xs">Nobody else can see this folder yet</p>
        )}
      </section>

      <section className={cn(section, 'rounded-b-base bg-chart-2/15')}>
        <h2 className={heading}>Danger</h2>
        <Button variant="danger" onClick={onDeleteFolder}>
          Delete folder
        </Button>
      </section>
    </aside>
  )
}
