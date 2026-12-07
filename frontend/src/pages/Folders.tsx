import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { createFolder, listFolders } from '@/api/folders'
import { Dropzone } from '@/components/Dropzone'
import { UploadBar } from '@/components/UploadBar'
import { useUploads } from '@/hooks/useUploads'
import type { Folder } from '@/types/folder'

/** Name of the directory the files were picked from. */
function directoryName(files: File[]): string {
  // webkitRelativePath looks like "directory/sub/photo.jpg"
  return files[0].webkitRelativePath.split('/')[0]
}

export function Folders() {
  const [folders, setFolders] = useState<Folder[]>([])
  const { uploads, start } = useUploads()

  useEffect(() => {
    listFolders().then(setFolders)
  }, [])

  async function handleDirectory(images: File[]) {
    const folder = await createFolder(directoryName(images))
    setFolders((current) => [folder, ...current])
    start(folder.id, images)
  }

  return (
    <div className="flex flex-col gap-6">
      <Dropzone directory onImages={handleDirectory}>
        Drop a folder of photos here, or click to choose one
      </Dropzone>

      {folders.length === 0 ? (
        <p>No folders yet</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4">
          {folders.map((folder) => (
            <li key={folder.id}>
              <Link
                to={`/admin/folders/${folder.id}`}
                className="flex flex-col gap-2 rounded-base border-2 border-border bg-secondary-background p-4 shadow-shadow"
              >
                <span className="block truncate text-lg font-heading">
                  {folder.name}
                </span>
                <span className="text-sm">
                  {new Date(folder.created_at).toLocaleDateString()}
                  {folder.on_home && (
                    <span className="ml-2 rounded-base border-2 border-border bg-main px-2 text-xs font-heading">
                      On home
                    </span>
                  )}
                </span>
                {uploads[folder.id] && (
                  <UploadBar upload={uploads[folder.id]} />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
