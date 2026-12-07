import { House } from 'lucide-react'
import { useRef, type ChangeEvent } from 'react'
import { ShareRow } from '@/components/ShareRow'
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
  /** the link made last, tagged "new" in the list */
  newestId?: string
  /** how many photos are ticked in the grid */
  selectedCount: number
  onHome: (onHome: boolean) => void
  onAddPhotos: (files: File[]) => void
  /**
   * Asks to start a link to the ticked photos, or to every photo of the
   * folder when none is ticked.
   */
  onNewLink: () => void
  /** tells which link the mouse is over, null when it leaves the list */
  onHoverShare: (share: Share | null) => void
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
  newestId,
  selectedCount,
  onHome,
  onAddPhotos,
  onNewLink,
  onHoverShare,
  onDeleteFolder,
}: FolderPanelProps) {
  const filePicker = useRef<HTMLInputElement>(null)
  const uploading = upload !== undefined && isRunning(upload)

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    onAddPhotos(Array.from(event.target.files ?? []))
    // lets the same files be picked again later
    event.target.value = ''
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

      <section className={section}>
        <h2 className={heading}>Share</h2>
        {/* a link shows stored photos: without one there is nothing to share */}
        <Button disabled={folder.photos.length === 0} onClick={onNewLink}>
          {selectedCount === 0
            ? `Create link to all ${plural(folder.photos.length, 'photo')}`
            : `Create link to ${plural(selectedCount, 'photo')}`}
        </Button>

        {/* many links scroll here instead of making the panel grow */}
        <ul
          className="-mx-1.5 flex max-h-56 flex-col overflow-y-auto"
          onMouseLeave={() => onHoverShare(null)}
        >
          {shares.map((share) => (
            <ShareRow
              key={share.id}
              share={share}
              isNew={share.id === newestId}
              onHover={() => onHoverShare(share)}
            />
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
