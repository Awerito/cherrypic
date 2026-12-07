import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Link,
  useBlocker,
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router'
import { getAnnouncement } from '@/api/announcement'
import { ApiError } from '@/api/client'
import { getFolder } from '@/api/folders'
import { createShare, revokeShare, updateShare } from '@/api/shares'
import type { HeaderSlot } from '@/components/AdminLayout'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CoverStar } from '@/components/CoverStar'
import { Lightbox } from '@/components/Lightbox'
import { LinkPanel } from '@/components/LinkPanel'
import { PhotoGrid } from '@/components/PhotoGrid'
import { plural } from '@/lib/format'
import {
  draftOf,
  newDraft,
  toBody,
  withCoverToggled,
  withPhotoToggled,
  type LinkDraft,
} from '@/lib/linkDraft'
import type { Announcement } from '@/types/announcement'
import type { FolderDetail } from '@/types/folder'
import type { Share } from '@/types/share'

/** What the page works with, once it is all read from the server. */
interface Loaded {
  folder: FolderDetail
  /** the link as it stands, null for one that does not exist yet */
  link: Share | null
  announcement: Announcement | null
  /** the draft as it was when the page opened */
  start: LinkDraft
}

/**
 * The page of one share link of a folder: its photos, its cover and its
 * settings. It works on a draft, and the link is created or changed only
 * when the admin confirms it.
 */
export function FolderLink() {
  // linkId is missing on the page of a link that does not exist yet
  const { folderId, linkId } = useParams() as {
    folderId: string
    linkId?: string
  }
  // the photos the folder page asked a new link for
  const asked = useLocation().state as { photoIds?: string[] } | null
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [draft, setDraft] = useState<LinkDraft | null>(null)
  const [notFound, setNotFound] = useState(false)
  // position of the photo open in the lightbox, null while it is closed
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  // true once the draft was kept or the link revoked: leaving loses nothing
  const settled = useRef(false)
  const navigate = useNavigate()
  const headerSlot = useOutletContext<HeaderSlot>()

  useEffect(() => {
    Promise.all([getFolder(folderId), getAnnouncement()])
      .then(([folder, announcement]) => {
        const link = folder.shares.find(({ id }) => id === linkId) ?? null
        if (linkId && !link) return setNotFound(true)
        const start = link
          ? draftOf(link)
          : newDraft(asked?.photoIds ?? folder.photos.map(({ id }) => id))
        setLoaded({ folder, link, announcement, start })
        setDraft(start)
      })
      .catch((error) => {
        if (!(error instanceof ApiError && error.status === 404)) throw error
        setNotFound(true)
      })
    // what the folder page asked for is read once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folderId, linkId])

  const changed =
    loaded !== null && JSON.stringify(draft) !== JSON.stringify(loaded.start)
  // a link that does not exist yet is all unsaved
  const unsaved = loaded !== null && (loaded.link === null || changed)

  // leaving the page with work that was not confirmed asks first
  const blocker = useBlocker(() => unsaved && !settled.current)
  useEffect(() => {
    if (!unsaved) return
    // closing or reloading the tab makes the browser ask as well
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  if (notFound) return <p>Link not found</p>
  if (!loaded || !draft) return null
  const { folder, link, announcement } = loaded
  const folderPath = `/admin/folders/${folder.id}`
  const order = folder.photos.map(({ id }) => id)
  const included = new Set(draft.photoIds)

  async function handleKeep() {
    const body = toBody(draft!, link?.expires_at ?? null, Date.now())
    const kept = link
      ? await updateShare(link.id, body)
      : await createShare(folder.id, body)
    settled.current = true
    // the folder page tags a link that was just created
    navigate(folderPath, { state: link ? null : { newestId: kept.id } })
  }

  async function handleRevoke() {
    await revokeShare(link!.id)
    settled.current = true
    navigate(folderPath)
  }

  // each change builds on the draft as it stands at that moment, not as it
  // was when the page was last drawn: two quick clicks both count
  const toggle = (photoId: string) =>
    setDraft((current) => current && withPhotoToggled(current, photoId, order))
  const toggleCover = (photoId: string) =>
    setDraft((current) => current && withCoverToggled(current, photoId, order))

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
      {/* the header says where this is: the folder, then the link by its
          title, as the title field has it */}
      {headerSlot &&
        createPortal(
          <>
            <span aria-hidden="true">/</span>
            <Link to={folderPath} className="truncate">
              {folder.name}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="truncate">
              {draft.title || (link ? 'link' : 'new link')}
            </span>
          </>,
          headerSlot,
        )}

      <div>
        <div className="mb-3 flex min-h-8 flex-wrap items-center gap-3 text-sm">
          <b>
            {draft.photoIds.length} of {folder.photos.length} photos in this
            link
          </b>
          <span className="text-xs">
            {plural(draft.coverIds.length, 'cover photo')}
          </span>
          {unsaved && (
            <span className="rounded-base border-2 border-border bg-chart-3 px-1.5 text-xs font-heading text-black">
              {link ? 'Changes not saved yet' : 'Not created yet'}
            </span>
          )}
        </div>
        {/* every photo of the folder: a tick puts it in the link, and a star
            puts a photo of the link on its cover */}
        <PhotoGrid
          photos={folder.photos}
          onOpen={setOpenIndex}
          selection={{ selectedIds: included, onToggle: toggle }}
          frame={(photoId) =>
            draft.coverIds.includes(photoId) ? 'pointed' : undefined
          }
          isDimmed={(photoId) => !included.has(photoId)}
          corner={(photo) =>
            included.has(photo.id) && (
              <CoverStar
                filename={photo.filename}
                starred={draft.coverIds.includes(photo.id)}
                onToggle={() => toggleCover(photo.id)}
              />
            )
          }
        />
      </div>

      <LinkPanel
        folderName={folder.name}
        link={link}
        draft={draft}
        announcement={announcement}
        unsaved={unsaved}
        onChange={setDraft}
        onKeep={handleKeep}
        onLeave={() => navigate(folderPath)}
        onRevoke={handleRevoke}
      />

      {openIndex !== null && (
        <Lightbox
          photos={folder.photos}
          index={openIndex}
          onIndex={setOpenIndex}
          selection={{ selectedIds: included, onToggle: toggle }}
        />
      )}

      {blocker.state === 'blocked' && (
        <ConfirmDialog
          title={link ? 'Leave without saving?' : 'Leave without creating?'}
          confirmLabel={link ? 'Discard changes' : 'Discard link'}
          onConfirm={() => blocker.proceed()}
          onCancel={() => blocker.reset()}
        >
          {link
            ? 'The changes to this link were not saved.'
            : 'This link was not created.'}
        </ConfirmDialog>
      )}
    </div>
  )
}
