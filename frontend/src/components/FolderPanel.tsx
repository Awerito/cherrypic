import { useEffect, useRef, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelSection } from '@/components/Panel'
import { ShareRow } from '@/components/ShareRow'
import { UploadLine } from '@/components/UploadLine'
import { Button } from '@/components/ui/button'
import { isRunning, type Upload } from '@/hooks/useUploads'
import { formatDate } from '@/lib/format'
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
  onAddPhotos,
  onNewLink,
  onHoverShare,
  onDeleteFolder,
}: FolderPanelProps) {
  const { t } = useTranslation()
  const filePicker = useRef<HTMLInputElement>(null)
  const uploading = upload !== undefined && isRunning(upload)

  // a panel that goes away takes the mouse off its links: no row is left to
  // tell that it moved on
  useEffect(() => () => onHoverShare(null), [onHoverShare])

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    onAddPhotos(Array.from(event.target.files ?? []))
    // lets the same files be picked again later
    event.target.value = ''
  }

  return (
    <Panel>
      <PanelSection title={t('admin.folder.section_folder')}>
        <p className="text-xs">
          {t('admin.folder.summary', {
            photos: t('count.photos', { count: folder.photos.length }),
            date: formatDate(folder.created_at),
          })}
        </p>
        <Button variant="neutral" onClick={() => filePicker.current?.click()}>
          {t('admin.folder.add_photos')}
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
            ? t('admin.folder.uploading', {
                uploaded: upload.uploaded,
                total: upload.total,
              })
            : t('admin.folder.or_drop')}
          {upload && upload.failed > 0 && (
            <span className="font-heading text-red-600">
              {' '}
              · {t('admin.failed', { failed: upload.failed })}
            </span>
          )}
        </p>
        {upload && <UploadLine upload={upload} />}
      </PanelSection>

      <PanelSection title={t('admin.folder.section_share')}>
        {/* a link shows stored photos: without one there is nothing to share */}
        <Button disabled={folder.photos.length === 0} onClick={onNewLink}>
          {selectedCount === 0
            ? t('admin.folder.link_all', { count: folder.photos.length })
            : t('admin.folder.link_some', { count: selectedCount })}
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
          <p className="text-xs">{t('admin.folder.nobody')}</p>
        )}
      </PanelSection>

      <PanelSection title={t('admin.section_danger')} danger>
        <Button variant="danger" onClick={onDeleteFolder}>
          {t('admin.folder.delete_folder')}
        </Button>
      </PanelSection>
    </Panel>
  )
}
