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

/** times a step of an upload is tried before giving up */
const ATTEMPTS = 3

/**
 * Runs a request again when the network or the server fails, waiting a
 * little longer each time. A 4xx answer is final: asking again gets the same.
 */
async function withRetries<T>(request: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request()
    } catch (error) {
      const final = error instanceof ApiError && error.status < 500
      if (final || attempt === ATTEMPTS) throw error
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000))
    }
  }
}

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
  const { id, upload_url } = await withRetries(() =>
    post<PhotoUpload>(`/folders/${folderId}/photos`, {
      filename: file.name,
      content_type: file.type,
    }),
  )
  await withRetries(async () => {
    const stored = await fetch(upload_url, {
      method: 'PUT',
      // must equal the content type the URL was signed for
      headers: { 'Content-Type': file.type },
      body: file,
    })
    if (!stored.ok) throw new ApiError(stored.status)
  })
  return withRetries(() => post<Photo>(`/photos/${id}/complete`))
}
