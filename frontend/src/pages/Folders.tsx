import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { createFolder, deleteFolder, listFolders } from '@/api/folders'
import { AnnouncementForm } from '@/components/AnnouncementForm'
import { Dropzone } from '@/components/Dropzone'
import { FolderCard } from '@/components/FolderCard'
import { isRunning, useUploads } from '@/hooks/useUploads'
import type { Folder } from '@/types/folder'

/** Name of the directory the files were picked from. */
function directoryName(files: File[]): string {
  // webkitRelativePath looks like "directory/sub/photo.jpg"
  return files[0].webkitRelativePath.split('/')[0]
}

export function Folders() {
  const { t } = useTranslation()
  const [folders, setFolders] = useState<Folder[]>([])
  const { uploads, start } = useUploads()
  const runningCount = Object.values(uploads).filter(isRunning).length

  // loads the list, and again whenever an upload starts or finishes, so
  // photo counts and covers reflect what was stored
  useEffect(() => {
    listFolders().then((listed) => {
      const listedIds = new Set(listed.map(({ id }) => id))
      // the list leaves out a folder until its first photo is stored: one
      // just created here stays on screen while its upload runs
      const starting = (folder: Folder) =>
        !listedIds.has(folder.id) &&
        uploads[folder.id] !== undefined &&
        isRunning(uploads[folder.id])
      setFolders((current) => [...current.filter(starting), ...listed])
    })
    // uploads changes identity on every progress tick: runningCount is the
    // part of it this effect reacts to
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runningCount])

  async function handleDirectory(images: File[]) {
    const folder = await createFolder(directoryName(images))
    setFolders((current) => [folder, ...current])
    const stored = await start(folder.id, images)
    if (stored > 0) return
    // every upload failed: empty folders do not exist
    await deleteFolder(folder.id)
    setFolders((current) => current.filter(({ id }) => id !== folder.id))
  }

  return (
    <div className="flex flex-col gap-8">
      <AnnouncementForm />

      <Dropzone onImages={handleDirectory}>{t('admin.folders.drop')}</Dropzone>

      {folders.length === 0 ? (
        <p>{t('admin.folders.none')}</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-x-6 gap-y-8">
          {folders.map((folder) => (
            <li key={folder.id}>
              <FolderCard folder={folder} upload={uploads[folder.id]} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
