import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ApiError } from '@/api/client'
import { deleteFolder, getFolder, setFolderHome } from '@/api/folders'
import { deletePhotos } from '@/api/photos'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Dropzone } from '@/components/Dropzone'
import { Lightbox } from '@/components/Lightbox'
import { PhotoGrid } from '@/components/PhotoGrid'
import { SelectionBar } from '@/components/SelectionBar'
import { SharePanel } from '@/components/SharePanel'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { UploadStatus } from '@/components/UploadStatus'
import { useShares } from '@/hooks/useShares'
import { useUpload } from '@/hooks/useUpload'
import type { FolderDetail } from '@/types/folder'
import type { Photo } from '@/types/photo'

/** Inserts a photo keeping the list ordered by filename, as the backend lists it. */
function withPhoto(photos: Photo[], photo: Photo): Photo[] {
  return [...photos, photo].sort((a, b) => a.filename.localeCompare(b.filename))
}

export function Folder() {
  const { folderId } = useParams() as { folderId: string }
  const [folder, setFolder] = useState<FolderDetail | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  // position of the photo open in the lightbox, null while it is closed
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  // which irreversible action is waiting for confirmation, if any
  const [confirming, setConfirming] = useState<'folder' | 'photos' | null>(null)
  const { upload, progress, uploading } = useUpload()
  const shares = useShares(folderId)
  const navigate = useNavigate()

  useEffect(() => {
    getFolder(folderId)
      .then(setFolder)
      .catch((error) => {
        if (!(error instanceof ApiError && error.status === 404)) throw error
        setNotFound(true)
      })
  }, [folderId])

  if (notFound) return <p>Folder not found</p>
  if (!folder) return null

  function addPhoto(photo: Photo) {
    setFolder(
      (current) =>
        current && { ...current, photos: withPhoto(current.photos, photo) },
    )
  }

  function toggle(photoId: string) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (!next.delete(photoId)) next.add(photoId)
      return next
    })
  }

  const handleHome = async (onHome: boolean) => {
    const updated = await setFolderHome(folder.id, onHome)
    setFolder((current) => current && { ...current, on_home: updated.on_home })
  }

  const handleDeleteFolder = async () => {
    await deleteFolder(folder.id)
    navigate('/admin')
  }

  const handleDeletePhotos = async () => {
    await deletePhotos(folder.id, [...selectedIds])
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">{folder.name}</h1>
        <Button variant="neutral" onClick={() => setConfirming('folder')}>
          Delete folder
        </Button>
      </div>

      <label className="flex w-fit cursor-pointer items-center gap-3 font-heading">
        <Checkbox
          checked={folder.on_home}
          onCheckedChange={handleHome}
          className="size-6 bg-secondary-background"
        />
        Show on the public home page, free for anyone to download
      </label>

      <SharePanel
        shares={shares.shares}
        onCreate={(lifetime) => shares.create(lifetime, null)}
        onRevoke={shares.revoke}
      />

      <Dropzone
        disabled={uploading}
        onImages={(images) => upload(folder.id, images, addPhoto)}
      >
        Drop more photos here, or click to choose them
      </Dropzone>

      {progress && <UploadStatus progress={progress} />}

      {folder.photos.length === 0 ? (
        <p>No photos yet</p>
      ) : (
        <>
          <SelectionBar
            // remounts when photos are added or deleted, dropping the link
            // it was showing, which may no longer exist
            key={folder.photos.length}
            count={selectedIds.size}
            total={folder.photos.length}
            onSelectAll={() =>
              setSelectedIds(new Set(folder.photos.map(({ id }) => id)))
            }
            onClear={() => setSelectedIds(new Set())}
            onShare={(lifetime) => shares.create(lifetime, [...selectedIds])}
            onDelete={() => setConfirming('photos')}
          />
          <PhotoGrid
            photos={folder.photos}
            onOpen={setOpenIndex}
            selection={{ selectedIds, onToggle: toggle }}
          />
        </>
      )}

      {openIndex !== null && (
        <Lightbox
          photos={folder.photos}
          index={openIndex}
          onIndex={setOpenIndex}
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
          title={`Delete ${selectedIds.size} photos?`}
          confirmLabel={`Delete ${selectedIds.size} photos`}
          onConfirm={handleDeletePhotos}
          onCancel={() => setConfirming(null)}
        >
          They are deleted for good and disappear from every share link. This
          cannot be undone.
        </ConfirmDialog>
      )}
    </div>
  )
}
