import { useEffect, useRef, useState, type DragEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useOutletContext, useParams } from 'react-router'
import { ApiError } from '@/api/client'
import {
  deleteFolder,
  getFolder,
  renameFolder,
  setFolderHome,
} from '@/api/folders'
import { deletePhotos } from '@/api/photos'
import type { HeaderSlot } from '@/components/AdminLayout'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FolderName } from '@/components/FolderName'
import { FolderPanel } from '@/components/FolderPanel'
import { Lightbox } from '@/components/Lightbox'
import { PhotoGrid } from '@/components/PhotoGrid'
import { useShares } from '@/hooks/useShares'
import { useUploads } from '@/hooks/useUploads'
import { plural } from '@/lib/format'
import type { FolderDetail } from '@/types/folder'
import type { Photo } from '@/types/photo'
import type { Share } from '@/types/share'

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
  const { uploads, start } = useUploads()
  const shares = useShares(folderId)
  const navigate = useNavigate()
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

  if (notFound) return <p>Folder not found</p>
  if (!folder) return null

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

  const handleHome = async (onHome: boolean) => {
    const updated = await setFolderHome(folder.id, onHome)
    setFolder((current) => current && { ...current, on_home: updated.on_home })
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
    shares.reload()
  }

  function handleDragOver(event: DragEvent) {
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

  return (
    <div
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* the folder name lives in the page header, after "cherrypic /" */}
      {headerSlot &&
        createPortal(
          <>
            <span aria-hidden="true">/</span>
            <FolderName name={folder.name} onRename={handleRename} />
          </>,
          headerSlot,
        )}

      <div>
        {folder.photos.length === 0 ? (
          <p>Photos show up here as they finish uploading</p>
        ) : (
          <PhotoGrid
            photos={folder.photos}
            onOpen={setOpenIndex}
            selection={{ selectedIds, onToggle: toggle }}
            isHighlighted={
              hoveredShare
                ? (photoId) =>
                    hoveredShare.photo_ids === null ||
                    hoveredShare.photo_ids.includes(photoId)
                : undefined
            }
          />
        )}
      </div>

      <FolderPanel
        folder={folder}
        upload={upload}
        shares={shares.shares}
        selectedCount={selectedIds.size}
        onHome={handleHome}
        onAddPhotos={addPhotos}
        onCreateLink={(lifetime, isMonetized) =>
          shares.create(
            lifetime,
            selectedIds.size === 0 ? null : [...selectedIds],
            isMonetized,
          )
        }
        onMonetize={shares.monetize}
        onRevoke={shares.revoke}
        onHoverShare={setHoveredShare}
        onSelectAll={() =>
          setSelectedIds(new Set(folder.photos.map(({ id }) => id)))
        }
        onClearSelection={() => setSelectedIds(new Set())}
        onDeleteSelected={() => setConfirming('photos')}
        onDeleteFolder={() => setConfirming('folder')}
      />

      {dragging && (
        // lets the drag events through to the page underneath
        <div className="pointer-events-none fixed inset-0 z-20 grid place-items-center bg-overlay">
          <p className="rounded-base border-2 border-border bg-secondary-background px-6 py-4 text-xl font-heading shadow-shadow">
            Drop to add to {folder.name}
          </p>
        </div>
      )}

      {openIndex !== null && (
        <Lightbox
          photos={folder.photos}
          index={openIndex}
          onIndex={setOpenIndex}
          selection={{ selectedIds, onToggle: toggle }}
        />
      )}

      {confirming === 'folder' && (
        <ConfirmDialog
          title={`Delete "${folder.name}"?`}
          confirmLabel="Delete folder"
          onConfirm={handleDeleteFolder}
          onCancel={() => setConfirming(null)}
        >
          Its {folder.photos.length} photos and every share link to it are
          deleted for good. This cannot be undone.
        </ConfirmDialog>
      )}

      {confirming === 'photos' && (
        <ConfirmDialog
          title={`Delete ${plural(selectedIds.size, 'photo')}?`}
          confirmLabel={`Delete ${plural(selectedIds.size, 'photo')}`}
          onConfirm={handleDeletePhotos}
          onCancel={() => setConfirming(null)}
        >
          They are deleted for good and disappear from every share link.
          {selectedIds.size === folder.photos.length &&
            ' These are all the photos of the folder, so the folder is deleted too.'}{' '}
          This cannot be undone.
        </ConfirmDialog>
      )}
    </div>
  )
}
