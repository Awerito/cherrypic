import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { ApiError } from '@/api/client'
import { getFolder, setFolderHome } from '@/api/folders'
import { Dropzone } from '@/components/Dropzone'
import { Lightbox } from '@/components/Lightbox'
import { PhotoGrid } from '@/components/PhotoGrid'
import { SharePanel } from '@/components/SharePanel'
import { Checkbox } from '@/components/ui/checkbox'
import { UploadStatus } from '@/components/UploadStatus'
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
  // position of the photo open in the lightbox, null while it is closed
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const { upload, progress, uploading } = useUpload()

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

  const handleHome = async (onHome: boolean) => {
    const updated = await setFolderHome(folder.id, onHome)
    setFolder((current) => current && { ...current, on_home: updated.on_home })
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl">{folder.name}</h1>

      <label className="flex w-fit cursor-pointer items-center gap-3 font-heading">
        <Checkbox
          checked={folder.on_home}
          onCheckedChange={handleHome}
          className="size-6 bg-secondary-background"
        />
        Show on the public home page, free for anyone to download
      </label>

      <SharePanel folderId={folder.id} />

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
        <PhotoGrid photos={folder.photos} onOpen={setOpenIndex} />
      )}

      {openIndex !== null && (
        <Lightbox
          photos={folder.photos}
          index={openIndex}
          onIndex={setOpenIndex}
        />
      )}
    </div>
  )
}
