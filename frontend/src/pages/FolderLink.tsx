import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import {
  useBlocker,
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router'
import { getAnnouncement } from '@/api/announcement'
import { createShare, revokeShare, updateShare } from '@/api/shares'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CoverStar } from '@/components/CoverStar'
import { LinkPanel } from '@/components/LinkPanel'
import {
  draftOf,
  newDraft,
  toBody,
  withCoverToggled,
  withPhotoToggled,
} from '@/lib/linkDraft'
import type { FolderOutlet } from '@/pages/Folder'
import type { Announcement } from '@/types/announcement'

/**
 * The page of one share link of a folder: its photos, its cover and its
 * settings. It opens over the page of the folder, which goes on drawing the
 * photos: this page puts on them what the link has, and stands in for the
 * panel. It works on a draft, and the link is created or changed only when
 * the admin confirms it.
 */
export function FolderLink() {
  const { t } = useTranslation()
  // linkId is missing on the page of a link that does not exist yet
  const { linkId } = useParams() as { linkId?: string }
  const { folder, headerSlot, showLink, reloadLinks } =
    useOutletContext<FolderOutlet>()
  // the photos the folder page asked a new link for
  const asked = useLocation().state as { photoIds?: string[] } | null
  // the link as it stood when the page opened, null for one that does not
  // exist yet
  const [link] = useState(
    () => folder.shares.find(({ id }) => id === linkId) ?? null,
  )
  // the draft as it was when the page opened
  const [start] = useState(() =>
    link
      ? draftOf(link)
      : newDraft(asked?.photoIds ?? folder.photos.map(({ id }) => id)),
  )
  const [draft, setDraft] = useState(start)
  const [announcement, setAnnouncement] = useState<Announcement | null>(null)
  // true once the draft was kept or the link revoked: leaving loses nothing
  const settled = useRef(false)
  // true while the admin is asked whether to revoke the link
  const [revoking, setRevoking] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    getAnnouncement().then(setAnnouncement)
  }, [])

  const notFound = linkId !== undefined && link === null
  const changed = JSON.stringify(draft) !== JSON.stringify(start)
  // a link that does not exist yet is all unsaved
  const unsaved = !notFound && (link === null || changed)

  // leaving the page with work that was not confirmed asks first
  const blocker = useBlocker(() => unsaved && !settled.current)
  useEffect(() => {
    if (!unsaved) return
    // closing or reloading the tab makes the browser ask as well
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  // a layout effect: the photos never get painted without what the link
  // puts on them
  useLayoutEffect(() => {
    if (notFound) return
    const order = folder.photos.map(({ id }) => id)
    const included = new Set(draft.photoIds)
    // each change builds on the draft as it stands at that moment, not as it
    // was when the page was last drawn: two quick clicks both count
    const toggle = (photoId: string) =>
      setDraft((current) => withPhotoToggled(current, photoId, order))
    const toggleCover = (photoId: string) =>
      setDraft((current) => withCoverToggled(current, photoId, order))

    showLink({
      toolbar: (
        <>
          <b>
            {t('admin.link.in_link', {
              included: draft.photoIds.length,
              total: folder.photos.length,
            })}
          </b>
          <span className="text-xs">
            {t('admin.link.cover_photos', { count: draft.coverIds.length })}
          </span>
          {unsaved && (
            <span className="rounded-base border-2 border-border bg-chart-3 px-1.5 text-xs font-heading text-black">
              {link ? t('admin.link.not_saved') : t('admin.link.not_created')}
            </span>
          )}
        </>
      ),
      // every photo of the folder: a tick puts it in the link, and a star
      // puts a photo of the link on its cover
      grid: {
        selection: { selectedIds: included, onToggle: toggle },
        frame: (photoId) =>
          draft.coverIds.includes(photoId) ? 'pointed' : undefined,
        isDimmed: (photoId) => !included.has(photoId),
        corner: (photo) =>
          included.has(photo.id) && (
            <CoverStar
              filename={photo.filename}
              starred={draft.coverIds.includes(photo.id)}
              onToggle={() => toggleCover(photo.id)}
            />
          ),
      },
    })
  }, [notFound, folder.photos, draft, unsaved, link, showLink, t])
  // leaving the page gives the photos back to the folder
  useLayoutEffect(() => () => showLink(null), [showLink])

  if (notFound) return <p>{t('admin.link.not_found')}</p>
  const folderPath = `/admin/folders/${folder.id}`

  async function handleKeep() {
    const body = toBody(draft, link?.expires_at ?? null, Date.now())
    const kept = link
      ? await updateShare(link.id, body)
      : await createShare(folder.id, body)
    settled.current = true
    // the folder lists the link as it was kept
    await reloadLinks()
    // the folder page tags a link that was just created
    navigate(folderPath, { state: link ? null : { newestId: kept.id } })
  }

  async function handleRevoke() {
    await revokeShare(link!.id)
    settled.current = true
    await reloadLinks()
    navigate(folderPath)
  }

  return (
    <>
      {/* the header says where this is: after the folder, the link by its
          title, as the title field has it */}
      {headerSlot &&
        createPortal(
          <>
            <span aria-hidden="true">/</span>
            <span className="truncate">
              {draft.title ||
                (link ? t('admin.link.crumb') : t('admin.link.crumb_new'))}
            </span>
          </>,
          headerSlot,
        )}

      <LinkPanel
        folderName={folder.name}
        link={link}
        draft={draft}
        announcement={announcement}
        unsaved={unsaved}
        onChange={setDraft}
        onKeep={handleKeep}
        onLeave={() => navigate(folderPath)}
        onRevoke={() => setRevoking(true)}
      />

      {revoking && (
        <ConfirmDialog
          title={t('admin.link.revoke_title')}
          confirmLabel={t('admin.link.revoke')}
          onConfirm={handleRevoke}
          onCancel={() => setRevoking(false)}
        >
          {t('admin.link.revoke_text')}
        </ConfirmDialog>
      )}

      {blocker.state === 'blocked' && (
        <ConfirmDialog
          title={
            link
              ? t('admin.link.leave_saved_title')
              : t('admin.link.leave_new_title')
          }
          confirmLabel={
            link ? t('admin.link.discard_changes') : t('admin.link.discard')
          }
          onConfirm={() => blocker.proceed()}
          onCancel={() => blocker.reset()}
        >
          {link
            ? t('admin.link.leave_saved_text')
            : t('admin.link.leave_new_text')}
        </ConfirmDialog>
      )}
    </>
  )
}
