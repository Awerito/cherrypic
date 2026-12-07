import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { createFolder, listFolders } from '@/api/folders'
import { Dropzone } from '@/components/Dropzone'
import { UploadStatus } from '@/components/UploadStatus'
import { useUpload } from '@/hooks/useUpload'
import type { Folder } from '@/types/folder'

/** Name of the directory the files were picked from. */
function directoryName(files: File[]): string {
  // webkitRelativePath looks like "directory/sub/photo.jpg"
  return files[0].webkitRelativePath.split('/')[0]
}

export function Folders() {
  const [folders, setFolders] = useState<Folder[]>([])
  const { upload, progress, uploading } = useUpload()
  const navigate = useNavigate()

  useEffect(() => {
    listFolders().then(setFolders)
  }, [])

  async function handleDirectory(images: File[]) {
    const folder = await createFolder(directoryName(images))
    setFolders((current) => [folder, ...current])
    await upload(folder.id, images)
    navigate(`/admin/folders/${folder.id}`)
  }

  return (
    <div className="flex flex-col gap-6">
      <Dropzone directory disabled={uploading} onImages={handleDirectory}>
        Drop a folder of photos here, or click to choose one
      </Dropzone>

      {progress && <UploadStatus progress={progress} />}

      {folders.length === 0 ? (
        <p>No folders yet</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4">
          {folders.map((folder) => (
            <li key={folder.id}>
              <Link
                to={`/admin/folders/${folder.id}`}
                className="block rounded-base border-2 border-border bg-secondary-background p-4 shadow-shadow"
              >
                <span className="block truncate text-lg font-heading">
                  {folder.name}
                </span>
                <span className="text-sm">
                  {new Date(folder.created_at).toLocaleDateString()}
                </span>
                {folder.on_home && (
                  <span className="ml-2 rounded-base border-2 border-border bg-main px-2 text-xs font-heading">
                    On home
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
