import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import {
  Link,
  Outlet,
  useLocation,
  useNavigate,
  useOutlet,
  useOutletContext,
  useParams,
} from 'react-router'
import { ApiError } from '@/api/client'
import { deleteFolder, getFolder, renameFolder } from '@/api/folders'
import { deletePhotos } from '@/api/photos'
import { listShares } from '@/api/shares'
import type { HeaderSlot } from '@/components/AdminLayout'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CoverStar } from '@/components/CoverStar'
import { FolderName } from '@/components/FolderName'
import { FolderPanel } from '@/components/FolderPanel'
import { Lightbox } from '@/components/Lightbox'
import { PhotoGrid, type PhotoGridProps } from '@/components/PhotoGrid'
import { Button } from '@/components/ui/button'
import { useUploads } from '@/hooks/useUploads'
import type { FolderDetail } from '@/types/folder'
import type { Photo } from '@/types/photo'
import type { Share } from '@/types/share'

/** What the photos of the folder show and take, besides the photos. */
type GridView = Required<
  Pick<PhotoGridProps<Photo>, 'selection' | 'frame' | 'isDimmed' | 'corner'>
>

/** What the page of a link puts on the photos of the folder while it is open. */
export interface LinkView {
  /** the line right over the photos */
  toolbar: ReactNode
  grid: GridView
}

/**
 * What the page of a link receives, through useOutletContext, from the
 * folder it opens over.
 */
export interface FolderOutlet {
  folder: FolderDetail
  headerSlot: HeaderSlot
  /** puts the view of the link on the photos, and null takes it off */
  showLink: (view: LinkView | null) => void
  /** reads the links of the folder again, once one of them changed */
  reloadLinks: () => Promise<void>
}

/**
 * Inserts a photo keeping the list ordered by filename, as the backend
 * lists it. A photo already in the list is left alone.
 */
function withPhoto(photos: Photo[], photo: Photo): Photo[] {
  if (photos.some(({ id }) => id === photo.id)) return photos
  return [...photos, photo].sort((a, b) => a.filename.localeCompare(b.filename))
}

const onlyImages = (files: Iterable<File>) =>
  Array.from(files).filter((file) => file.type.startsWith('image/'))

export function Folder() {
  const { t } = useTranslation()
  const { folderId } = useParams() as { folderId: string }
  const [folder, setFolder] = useState<FolderDetail | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  // position of the photo open in the lightbox, null while it is closed
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  // which irreversible action is waiting for confirmation, if any
  const [confirming, setConfirming] = useState<'folder' | 'photos' | null>(null)
  // the share link under the mouse in the panel: its photos get pointed out
  const [hoveredShare, setHoveredShare] = useState<Share | null>(null)
  // true while files are being dragged over the page
  const [dragging, setDragging] = useState(false)
  // what the page of a link, open over this folder, shows on its photos
  const [linkView, setLinkView] = useState<LinkView | null>(null)
  // true while the page of a link is open over this folder
  const linkOpen = useOutlet() !== null
  const { uploads, start } = useUploads()
  const navigate = useNavigate()
  // what the page of a link leaves when it comes back here after creating it
  const arrival = useLocation().state as { newestId?: string } | null
  const headerSlot = useOutletContext<HeaderSlot>()

  // upload into this folder, possibly started from the folder list
  const upload = uploads[folderId]
  const storedCount = upload?.photos.length ?? 0
  // how many photos of the upload are already in the grid. Those stored
  // before this page loaded come with the folder itself
  const shownCount = useRef(storedCount)
  const loaded = folder !== null

  useEffect(() => {
    getFolder(folderId)
      .then(setFolder)
      .catch((error) => {
        if (!(error instanceof ApiError && error.status === 404)) throw error
        setNotFound(true)
      })
  }, [folderId])

  // add each photo to the grid as soon as its upload finishes
  useEffect(() => {
    if (!loaded || !upload) return
    const fresh = upload.photos.slice(shownCount.current)
    shownCount.current = upload.photos.length
    if (fresh.length === 0) return
    setFolder(
      (current) =>
        current && {
          ...current,
          photos: fresh.reduce(withPhoto, current.photos),
        },
    )
    // upload changes identity on every progress tick: storedCount is the
    // part of it this effect reacts to
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storedCount, loaded])

  if (notFound) return <p>{t('admin.folder.not_found')}</p>
  if (!folder) return null
  const folderPath = `/admin/folders/${folder.id}`

  const reloadLinks = async () => {
    const shares = await listShares(folderId)
    setFolder((current) => current && { ...current, shares })
  }

  function toggle(photoId: string) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (!next.delete(photoId)) next.add(photoId)
      return next
    })
  }

  const addPhotos = (files: Iterable<File>) => {
    const images = onlyImages(files)
    if (images.length > 0) start(folder.id, images)
  }

  const handleRename = async (name: string) => {
    const updated = await renameFolder(folder.id, name)
    setFolder((current) => current && { ...current, name: updated.name })
  }

  const handleDeleteFolder = async () => {
    await deleteFolder(folder.id)
    navigate('/admin')
  }

  const handleDeletePhotos = async () => {
    const { folder_deleted } = await deletePhotos(folder.id, [...selectedIds])
    if (folder_deleted) {
      navigate('/admin')
      return
    }
    setFolder(
      (current) =>
        current && {
          ...current,
          photos: current.photos.filter(({ id }) => !selectedIds.has(id)),
        },
    )
    setSelectedIds(new Set())
    setConfirming(null)
    // links limited to the deleted photos shrank or disappeared
    reloadLinks()
  }

  function handleDragOver(event: DragEvent) {
    // the page of a link takes no photos
    if (linkOpen) return
    // only files count: dragging text or a link around is not an upload
    if (!event.dataTransfer.types.includes('Files')) return
    // without this the browser refuses the drop and opens the file instead
    event.preventDefault()
    setDragging(true)
  }

  function handleDragLeave(event: DragEvent) {
    // moving between elements inside the page also fires this: only leaving
    // the page altogether ends the drag
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragging(false)
    }
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    addPhotos(event.dataTransfer.files)
  }

  const grid: GridView = linkView?.grid ?? {
    selection: { selectedIds, onToggle: toggle },
    // while a link is pointed at, its photos are framed and the rest step
    // back; otherwise the ticked ones are framed
    frame: (photoId) =>
      hoveredShare
        ? hoveredShare.photo_ids.includes(photoId)
          ? 'pointed'
          : undefined
        : selectedIds.has(photoId)
          ? 'picked'
          : undefined,
    isDimmed: (photoId) =>
      hoveredShare !== null && !hoveredShare.photo_ids.includes(photoId),
    corner: (photo) =>
      hoveredShare?.cover_ids.includes(photo.id) && (
        <CoverStar filename={photo.filename} starred />
      ),
  }

  return (
    <div
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* the folder name lives in the page header, after "cherrypic /". Under
          the page of a link it leads back here, and the link comes after it */}
      {headerSlot &&
        createPortal(
          <>
            <span aria-hidden="true">/</span>
            {linkOpen ? (
              <Link to={folderPath} className="truncate">
                {folder.name}
              </Link>
            ) : (
              <FolderName name={folder.name} onRename={handleRename} />
            )}
          </>,
          headerSlot,
        )}

      <div>
        {folder.photos.length === 0 ? (
          <p>{t('admin.folder.empty')}</p>
        ) : (
          <>
            {/* right over the photos: what is ticked on them, and what to do
                with it */}
            <div className="mb-3 flex min-h-8 flex-wrap items-center gap-3 text-sm">
              {linkView?.toolbar ?? (
                <>
                  <b>
                    {t('admin.folder.selected', {
                      selected: selectedIds.size,
                      total: folder.photos.length,
                    })}
                  </b>
                  {selectedIds.size < folder.photos.length && (
                    <button
                      type="button"
                      className="cursor-pointer text-xs underline"
                      onClick={() =>
                        setSelectedIds(
                          new Set(folder.photos.map(({ id }) => id)),
                        )
                      }
                    >
                      {t('common.select_all')}
                    </button>
                  )}
                  {selectedIds.size > 0 && (
                    <>
                      <button
                        type="button"
                        className="cursor-pointer text-xs underline"
                        onClick={() => setSelectedIds(new Set())}
                      >
                        {t('admin.folder.clear')}
                      </button>
                      <Button
                        variant="danger"
                        size="xs"
                        onClick={() => setConfirming('photos')}
                      >
                        {t('admin.folder.delete_photos', {
                          count: selectedIds.size,
                        })}
                      </Button>
                    </>
                  )}
                </>
              )}
            </div>
            {/* drawn once: the page of a link changes what is on the photos,
                never the photos */}
            <PhotoGrid photos={folder.photos} onOpen={setOpenIndex} {...grid} />
          </>
        )}
      </div>

      {linkOpen ? (
        <Outlet
          context={
            {
              folder,
              headerSlot,
              showLink: setLinkView,
              reloadLinks,
            } satisfies FolderOutlet
          }
        />
      ) : (
        <FolderPanel
          folder={folder}
          upload={upload}
          shares={folder.shares}
          newestId={arrival?.newestId}
          selectedCount={selectedIds.size}
          onAddPhotos={addPhotos}
          onNewLink={() =>
            // the link starts with what is ticked, or with every photo
            navigate('links/new', {
              state: {
                photoIds: folder.photos
                  .map(({ id }) => id)
                  .filter(
                    (id) => selectedIds.size === 0 || selectedIds.has(id),
                  ),
              },
            })
          }
          onHoverShare={setHoveredShare}
          onDeleteFolder={() => setConfirming('folder')}
        />
      )}

      {dragging && (
        // lets the drag events through to the page underneath
        <div className="pointer-events-none fixed inset-0 z-20 grid place-items-center bg-overlay">
          <p className="rounded-base border-2 border-border bg-secondary-background px-6 py-4 text-xl font-heading shadow-shadow">
            {t('admin.folder.drop', { name: folder.name })}
          </p>
        </div>
      )}

      {openIndex !== null && (
        <Lightbox
          photos={folder.photos}
          index={openIndex}
          onIndex={setOpenIndex}
          selection={grid.selection}
        />
      )}

      {confirming === 'folder' && (
        <ConfirmDialog
          title={t('admin.folder.delete_folder_title', { name: folder.name })}
          confirmLabel={t('admin.folder.delete_folder')}
          onConfirm={handleDeleteFolder}
          onCancel={() => setConfirming(null)}
        >
          {t('admin.folder.delete_folder_text', {
            photos: folder.photos.length,
          })}
        </ConfirmDialog>
      )}

      {confirming === 'photos' && (
        <ConfirmDialog
          title={t('admin.folder.delete_photos_title', {
            count: selectedIds.size,
          })}
          confirmLabel={t('admin.folder.delete_photos', {
            count: selectedIds.size,
          })}
          onConfirm={handleDeletePhotos}
          onCancel={() => setConfirming(null)}
        >
          {t('admin.folder.delete_photos_text')}
          {selectedIds.size === folder.photos.length &&
            ` ${t('admin.folder.delete_photos_all')}`}{' '}
          {t('admin.folder.cannot_undo')}
        </ConfirmDialog>
      )}
    </div>
  )
}
