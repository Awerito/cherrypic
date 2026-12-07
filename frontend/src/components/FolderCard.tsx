import { Link } from 'react-router'
import { HomeBookmark } from '@/components/HomeBookmark'
import { UploadLine } from '@/components/UploadLine'
import { isRunning, type Upload } from '@/hooks/useUploads'
import { formatDate, plural } from '@/lib/format'
import type { CoverPhoto, Folder } from '@/types/folder'
import type { Share } from '@/types/share'

/** photos a card shows at most */
const COVER_PHOTOS = 6
/** share links the detail panel spells out before summing up the rest */
const LISTED_SHARES = 3

/**
 * The photos to show for a folder: its own cover, topped up with the ones
 * an upload in progress has stored so far.
 */
function coverPhotos(folder: Folder, upload?: Upload): CoverPhoto[] {
  const known = new Set(folder.cover.map(({ id }) => id))
  const fresh = (upload?.photos ?? []).filter(({ id }) => !known.has(id))
  return [...folder.cover, ...fresh].slice(0, COVER_PHOTOS)
}

const describeShare = (share: Share) =>
  (share.photo_count === null
    ? 'Whole folder'
    : plural(share.photo_count, 'photo')) +
  (share.expires_at
    ? `, expires ${formatDate(share.expires_at)}`
    : ', never expires')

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
  const uploading = upload !== undefined && isRunning(upload)
  const count = uploading
    ? `${upload.uploaded} of ${upload.total} photos`
    : plural(folder.photo_count, 'photo')
  const links =
    folder.shares.length === 0
      ? 'no links'
      : plural(folder.shares.length, 'link')
  const cover = coverPhotos(folder, upload)
  // one or two photos cannot fill two rows: they share a single tall one
  const rowHeight = cover.length <= 2 ? 'h-full' : 'h-[5.4rem]'

  return (
    <Link
      to={`/admin/folders/${folder.id}`}
      // shows on hover a name too long to fit under the photos
      title={folder.name}
      className="group block"
    >
      <div className="relative overflow-hidden rounded-base border-2 border-border bg-border shadow-shadow">
        {/* same mosaic as inside the folder, cut to two rows of 5.4rem with
            a 2px gap: rows of one height, each photo in its own proportions */}
        <ul className="flex h-[calc(10.8rem+2px)] flex-wrap gap-0.5 overflow-hidden">
          {cover.map((photo) => (
            <li
              key={photo.id}
              className={`${rowHeight} grow`}
              style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
            >
              <img
                src={photo.thumb_url}
                alt=""
                loading="lazy"
                className="size-full object-cover"
              />
            </li>
          ))}
        </ul>

        {folder.on_home && <HomeBookmark />}

        {/* hidden while the detail panel, which repeats the number, is open */}
        <span className="absolute right-1.5 bottom-2 rounded-base border-2 border-border bg-secondary-background px-1.5 text-xs font-heading group-hover:hidden group-focus-visible:hidden">
          {count}
        </span>

        {/* waits off the left edge and slides in over the photos */}
        <div className="absolute inset-y-0 left-0 flex w-[62%] -translate-x-[101%] flex-col justify-between border-r-2 border-border bg-secondary-background p-3 transition-transform duration-150 ease-out group-hover:translate-x-0 group-focus-visible:translate-x-0">
          <p className="text-4xl leading-none font-heading">
            {uploading ? upload.uploaded : folder.photo_count}
            <span className="ml-1 text-xs font-base">
              {uploading ? `of ${upload.total} photos` : 'photos'}
            </span>
          </p>
          <ul className="flex flex-col gap-0.5 text-xs">
            {uploading && (
              <li>
                <b>Uploading</b>,{' '}
                {upload.total - upload.uploaded - upload.failed} to go
              </li>
            )}
            {folder.on_home && (
              <li>
                <b>On home</b>, free for anyone
              </li>
            )}
            <li>
              <b className="first-letter:uppercase">{links}</b>
            </li>
            {folder.shares.slice(0, LISTED_SHARES).map((share) => (
              <li key={share.id}>{describeShare(share)}</li>
            ))}
            {folder.shares.length > LISTED_SHARES && (
              <li>and {folder.shares.length - LISTED_SHARES} more</li>
            )}
            <li>Uploaded {formatDate(folder.created_at)}</li>
          </ul>
        </div>

        {upload && <UploadLine upload={upload} />}
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <span className="truncate text-lg font-heading">{folder.name}</span>
        <span className="text-xs whitespace-nowrap">
          {upload && upload.failed > 0 && (
            <span className="font-heading text-red-600">
              {upload.failed} failed ·{' '}
            </span>
          )}
          {links} · {formatDate(folder.created_at)}
        </span>
      </div>
    </Link>
  )
}
