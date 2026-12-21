import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CoverMosaic } from '@/components/CoverMosaic'
import { HomeBookmark } from '@/components/HomeBookmark'
import { UploadLine } from '@/components/UploadLine'
import { isRunning, type Upload } from '@/hooks/useUploads'
import { formatDate } from '@/lib/format'
import { PLACES } from '@/lib/mosaic'
import type { CoverPhoto, Folder } from '@/types/folder'
import type { Share } from '@/types/share'

/** share links the detail panel spells out before summing up the rest */
const LISTED_SHARES = 3

/**
 * The photos to show for a folder: its own cover, topped up with the ones
 * an upload in progress has stored so far.
 */
function coverPhotos(folder: Folder, upload?: Upload): CoverPhoto[] {
  const known = new Set(folder.cover.map(({ id }) => id))
  const fresh = (upload?.photos ?? []).filter(({ id }) => !known.has(id))
  // no more than the places of a cover: the rest would take turns in them
  return [...folder.cover, ...fresh].slice(0, PLACES)
}

const describeShare = (share: Share, t: TFunction) =>
  [
    t('count.photos', { count: share.photo_count }),
    share.expires_at
      ? t('admin.card.expires', { date: formatDate(share.expires_at) })
      : t('admin.card.never_expires'),
    share.on_home && t('admin.card.on_home'),
  ]
    .filter(Boolean)
    .join(', ')

interface FolderCardProps {
  folder: Folder
  /** the upload into this folder since the page loaded, if there was one */
  upload?: Upload
}

/**
 * A folder in the folder list: a two-row mosaic of its photos with the
 * basics as a caption, and the details on a panel that slides over the
 * photos on hover or keyboard focus.
 */
export function FolderCard({ folder, upload }: FolderCardProps) {
  const { t } = useTranslation()
  const uploading = upload !== undefined && isRunning(upload)
  const count = uploading
    ? t('admin.card.uploaded_of', {
        uploaded: upload.uploaded,
        total: upload.total,
      })
    : t('count.photos', { count: folder.photo_count })
  const links =
    folder.shares.length === 0
      ? t('admin.card.no_links')
      : t('count.links', { count: folder.shares.length })
  const cover = coverPhotos(folder, upload)

  return (
    <Link
      to={`/admin/folders/${folder.id}`}
      // shows on hover a name too long to fit under the photos
      title={folder.name}
      className="group block"
    >
      <div className="relative overflow-hidden rounded-base border-2 border-border bg-border shadow-shadow">
        {/* drawn afresh as an upload brings in photos */}
        <CoverMosaic key={cover.map(({ id }) => id).join()} photos={cover} />

        {folder.shares.some((share) => share.on_home) && <HomeBookmark />}

        {/* hidden while the detail panel, which repeats the number, is open */}
        <span className="absolute right-1.5 bottom-2 rounded-base border-2 border-border bg-secondary-background px-1.5 text-xs font-heading group-hover:hidden group-focus-visible:hidden">
          {count}
        </span>

        {/* waits off the left edge and slides in over the photos */}
        <div className="absolute inset-y-0 left-0 flex w-[62%] -translate-x-[101%] flex-col justify-between border-r-2 border-border bg-secondary-background p-3 transition-transform duration-150 ease-out group-hover:translate-x-0 group-focus-visible:translate-x-0">
          <p className="text-4xl leading-none font-heading">
            {uploading ? upload.uploaded : folder.photo_count}
            <span className="ml-1 text-xs font-base">
              {uploading
                ? t('admin.card.of_photos', { total: upload.total })
                : t('admin.card.photos')}
            </span>
          </p>
          <ul className="flex flex-col gap-0.5 text-xs">
            {uploading && (
              <li>
                <b>{t('admin.card.uploading')}</b>,{' '}
                {t('admin.card.to_go', {
                  left: upload.total - upload.uploaded - upload.failed,
                })}
              </li>
            )}
            <li>
              <b className="first-letter:uppercase">{links}</b>
            </li>
            {folder.shares.slice(0, LISTED_SHARES).map((share) => (
              <li key={share.id}>{describeShare(share, t)}</li>
            ))}
            {folder.shares.length > LISTED_SHARES && (
              <li>
                {t('admin.card.and_more', {
                  more: folder.shares.length - LISTED_SHARES,
                })}
              </li>
            )}
            <li>
              {t('admin.card.uploaded', {
                date: formatDate(folder.created_at),
              })}
            </li>
          </ul>
        </div>

        {upload && <UploadLine upload={upload} />}
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <span className="truncate text-lg font-heading">{folder.name}</span>
        <span className="text-xs whitespace-nowrap">
          {upload && upload.failed > 0 && (
            <span className="font-heading text-red-600">
              {t('admin.failed', { failed: upload.failed })} ·{' '}
            </span>
          )}
          {links} · {formatDate(folder.created_at)}
        </span>
      </div>
    </Link>
  )
}
