import type { Photo, PhotoUpload } from '@/types/photo'
import { ApiError, post } from './client'

/**
 * Deletes the given photos of a folder for good. folder_deleted tells
 * whether that left the folder empty, which deletes the folder too.
 */
export const deletePhotos = (folderId: string, photoIds: string[]) =>
  post<{ folder_deleted: boolean }>(`/folders/${folderId}/photos/delete`, {
    photo_ids: photoIds,
  })

/**
 * Uploads one image into a folder and returns it once processed.
 *
 * The file travels straight from the browser to the storage server: the
 * backend only hands out the upload URL and then builds the thumbnails.
 */
export async function uploadPhoto(
  folderId: string,
  file: File,
): Promise<Photo> {
  const { id, upload_url } = await post<PhotoUpload>(
    `/folders/${folderId}/photos`,
    { filename: file.name, content_type: file.type },
  )
  const stored = await fetch(upload_url, {
    method: 'PUT',
    // must equal the content type the URL was signed for
    headers: { 'Content-Type': file.type },
    body: file,
  })
  if (!stored.ok) throw new ApiError(stored.status)
  return post<Photo>(`/photos/${id}/complete`)
}
